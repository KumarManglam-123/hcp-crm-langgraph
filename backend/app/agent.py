import os
import json
from typing import Annotated, TypedDict
from dotenv import load_dotenv
from langchain_core.tools import tool
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode, tools_condition
from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import Interaction

load_dotenv()

TOOL_MODEL = "openai/gpt-oss-120b"
SUMMARY_MODEL = "openai/gpt-oss-20b"

llm_tools = ChatGroq(model=TOOL_MODEL, api_key=os.getenv("GROQ_API_KEY"), temperature=0)
llm_summary = ChatGroq(model=SUMMARY_MODEL, api_key=os.getenv("GROQ_API_KEY"), temperature=0.2)


def _db() -> Session:
    return SessionLocal()


@tool
def log_interaction(
    hcp_name: str,
    raw_text: str,
    interaction_type: str = "Meeting",
    interaction_date: str = "",
    interaction_time: str = "",
) -> str:
    """Log a new HCP interaction. Give it the HCP name and the raw freeform text
    describing what happened (e.g. from chat or a voice note). It uses the LLM to
    extract structured fields (topics discussed, sentiment, materials shared,
    samples distributed, outcomes, follow-up actions) before saving to the database."""
    extraction_prompt = (
        "Extract structured CRM fields from this field rep note about an HCP interaction. "
        "Return ONLY valid JSON with keys: topics_discussed (string), sentiment "
        "(one of Positive, Neutral, Negative), materials_shared (list of strings), "
        "samples_distributed (list of strings), outcomes (string), followup_actions (string).\n\n"
        f"Note: {raw_text}"
    )
    resp = llm_summary.invoke([HumanMessage(content=extraction_prompt)])
    cleaned = resp.content.strip().strip("`").replace("json\n", "", 1)
    try:
        data = json.loads(cleaned)
    except Exception:
        data = {
            "topics_discussed": raw_text,
            "sentiment": "Neutral",
            "materials_shared": [],
            "samples_distributed": [],
            "outcomes": "",
            "followup_actions": "",
        }

    db = _db()
    try:
        record = Interaction(
            hcp_name=hcp_name,
            interaction_type=interaction_type,
            interaction_date=interaction_date,
            interaction_time=interaction_time,
            topics_discussed=data.get("topics_discussed", ""),
            sentiment=data.get("sentiment", "Neutral"),
            materials_shared=data.get("materials_shared", []),
            samples_distributed=data.get("samples_distributed", []),
            outcomes=data.get("outcomes", ""),
            followup_actions=data.get("followup_actions", ""),
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return f"Logged interaction #{record.id} for {hcp_name}. Extracted: {json.dumps(data)}"
    finally:
        db.close()


@tool
def edit_interaction(interaction_id: int, field: str, new_value: str) -> str:
    """Edit an existing logged interaction. Provide the interaction_id, the field
    name to change (hcp_name, interaction_type, topics_discussed, sentiment,
    outcomes, followup_actions), and the new_value."""
    db = _db()
    try:
        record = db.query(Interaction).filter(Interaction.id == interaction_id).first()
        if not record:
            return f"No interaction found with id {interaction_id}"
        if not hasattr(record, field):
            return f"Field '{field}' does not exist on interaction"
        setattr(record, field, new_value)
        db.commit()
        return f"Updated interaction #{interaction_id}: {field} -> {new_value}"
    finally:
        db.close()


@tool
def summarize_voice_note(transcript: str) -> str:
    """Summarize a raw voice-note transcript of a rep describing an HCP visit into
    a concise 'Topics Discussed' paragraph suitable for the CRM form."""
    resp = llm_summary.invoke([
        HumanMessage(content=f"Summarize this voice note into 2-3 concise sentences "
                              f"suitable for a CRM 'Topics Discussed' field:\n\n{transcript}")
    ])
    return resp.content.strip()


@tool
def suggest_followups(hcp_name: str, topics_discussed: str, sentiment: str) -> str:
    """Suggest 2-4 concrete follow-up actions for a field rep based on the topics
    discussed and observed sentiment during an HCP interaction."""
    resp = llm_summary.invoke([
        HumanMessage(content=(
            f"An HCP interaction with {hcp_name} had sentiment '{sentiment}' and covered: "
            f"{topics_discussed}. Suggest 2-4 short, concrete follow-up actions for the "
            f"sales rep, one per line, no numbering."
        ))
    ])
    return resp.content.strip()


@tool
def get_hcp_history(hcp_name: str) -> str:
    """Retrieve past logged interactions for a given HCP so the agent has context
    on prior conversations, sentiment trends, and materials already shared."""
    db = _db()
    try:
        records = (
            db.query(Interaction)
            .filter(Interaction.hcp_name.ilike(f"%{hcp_name}%"))
            .order_by(Interaction.created_at.desc())
            .limit(5)
            .all()
        )
        if not records:
            return f"No prior interactions found for {hcp_name}."
        summary = []
        for r in records:
            summary.append(
                f"#{r.id} on {r.interaction_date}: {r.topics_discussed} "
                f"(sentiment: {r.sentiment})"
            )
        return "\n".join(summary)
    finally:
        db.close()


TOOLS = [log_interaction, edit_interaction, summarize_voice_note, suggest_followups, get_hcp_history]
llm_with_tools = llm_tools.bind_tools(TOOLS)


class AgentState(TypedDict):
    messages: Annotated[list, add_messages]


SYSTEM_PROMPT = SystemMessage(content=(
    "You are the AI assistant embedded in an AI-first CRM for pharmaceutical field reps, "
    "in the Healthcare Professional (HCP) Interaction module. You help reps log interactions "
    "conversationally instead of filling a long form. Use the log_interaction tool once you "
    "have enough info (at least an HCP name and some description of what happened). Use "
    "get_hcp_history when the rep references a past visit. Use suggest_followups after "
    "logging. Use edit_interaction if the rep wants to correct something already logged. "
    "Use summarize_voice_note if the rep pastes a raw voice transcript. Be concise and "
    "professional, like a helpful colleague, not a chatbot."
))


def agent_node(state: AgentState):
    messages = [SYSTEM_PROMPT] + state["messages"]
    response = llm_with_tools.invoke(messages)
    return {"messages": [response]}


graph_builder = StateGraph(AgentState)
graph_builder.add_node("agent", agent_node)
graph_builder.add_node("tools", ToolNode(TOOLS))
graph_builder.set_entry_point("agent")
graph_builder.add_conditional_edges("agent", tools_condition)
graph_builder.add_edge("tools", "agent")
graph = graph_builder.compile()


def run_agent(user_message: str) -> dict:
    result = graph.invoke({"messages": [HumanMessage(content=user_message)]})
    final_message = result["messages"][-1]
    tool_calls_used = [
        m.name for m in result["messages"]
        if hasattr(m, "name") and m.name and m.type == "tool"
    ]
    return {"reply": final_message.content, "tool_calls": tool_calls_used}
