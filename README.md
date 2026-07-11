# AI-First CRM — HCP Module: Log Interaction Screen

A field-rep-facing Log Interaction screen for a Healthcare Professional (HCP) CRM module.
Reps can log a visit either through a **structured form** or by talking to an **AI assistant**
in a chat panel, which uses a LangGraph agent backed by Groq to extract structured data,
summarize voice notes, and suggest follow-ups.

## Tech Stack
- **Frontend:** React + Redux Toolkit, Google Inter font
- **Backend:** Python, FastAPI
- **AI Agent:** LangGraph
- **LLMs (Groq):** `openai/gpt-oss-120b` for tool-calling/agent orchestration, `openai/gpt-oss-20b` for lightweight extraction/summarization.
  > **Note:** the assignment spec named `llama-3.3-70b-versatile` and `gemma2-9b-it`. Both were
  > discontinued by Groq (see [console.groq.com/docs/deprecations](https://console.groq.com/docs/deprecations)),
  > returning `model_decommissioned` errors as of this submission. `openai/gpt-oss-120b` and
  > `openai/gpt-oss-20b` are Groq's official recommended replacements for these exact models, so
  > they're used here as drop-in equivalents preserving the same "small model for extraction, larger
  > model for tool-calling" architecture the spec intended.
- **Database:** PostgreSQL (via `DATABASE_URL`; running on a free [Neon](https://neon.tech)
  instance for this submission). MySQL is also supported by swapping the URL scheme — both
  `psycopg2-binary` (Postgres) and `pymysql` (MySQL) drivers are already included in
  `requirements.txt`. SQLite is available as a local-only fallback but is **not** what the
  assignment spec asks for, so it isn't the default here.

## LangGraph Agent — Role & Tools

The agent sits behind the chat panel and acts as the rep's assistant for the HCP module: it
turns a freeform description of a visit into a structured CRM record, keeps records editable
via conversation, and proactively surfaces next steps — so the rep never has to fill the long
form by hand if they'd rather talk.

**5 tools:**
1. **`log_interaction`** — Takes the HCP name and raw freeform text, calls the LLM to extract
   topics discussed, sentiment, materials shared, samples distributed, outcomes, and
   follow-up actions as structured JSON, then writes a new row to the database.
2. **`edit_interaction`** — Takes an interaction ID, a field name, and a new value, and updates
   the existing database row (lets the rep correct a mistake conversationally, e.g. "actually
   change the sentiment to Positive").
3. **`summarize_voice_note`** — Condenses a raw voice-note transcript into a 2-3 sentence
   "Topics Discussed" summary.
4. **`suggest_followups`** — Given the topics and sentiment of an interaction, generates 2-4
   concrete follow-up actions for the rep.
5. **`get_hcp_history`** — Looks up the last 5 logged interactions for a given HCP so the agent
   has context on prior visits, sentiment trends, and what's already been shared.

## Project Structure
```
hcp-crm/
├── backend/
│   ├── app/
│   │   ├── main.py          FastAPI app + CORS
│   │   ├── routes.py        REST endpoints
│   │   ├── agent.py         LangGraph agent + 5 tools
│   │   ├── models.py        SQLAlchemy models
│   │   ├── schemas.py       Pydantic schemas
│   │   └── database.py      DB session setup
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   │   ├── InteractionForm.jsx
    │   │   └── ChatPanel.jsx
    │   ├── features/interactionSlice.js   Redux slice
    │   └── api.js
    └── package.json
```

## Setup — Windows (cmd.exe)

### 1. Backend
```cmd
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```
Open `.env` and fill in your keys. Get a free Groq API key at https://console.groq.com/keys
and a free Postgres instance at https://neon.tech or https://supabase.com:
```
GROQ_API_KEY=gsk_your_key_here
DATABASE_URL=postgresql://user:password@your-neon-host.neon.tech/hcp_crm?sslmode=require
```
Run the server:
```cmd
uvicorn app.main:app --reload --port 8000
```
Visit `http://localhost:8000/docs` to confirm the API is up.

### 2. Frontend
Open a second terminal:
```cmd
cd frontend
npm install
npm run dev
```
Visit `http://localhost:5173`.

## Using the App
- **Structured form (left panel):** Fill in HCP name, type, date/time, topics, materials,
  sentiment, outcomes, follow-ups, then click **Log Interaction**. Suggested follow-ups from
  the AI populate automatically after saving.
- **AI chat (right panel):** Type something like:
  `Met Dr. Sharma, discussed OncoBoost Phase III data, she was positive and asked for the
  brochure` — the agent extracts the fields and logs the interaction, then confirms what was
  logged. Try `What did I discuss with Dr. Sharma last time?` to trigger `get_hcp_history`,
  `Change the sentiment on interaction 1 to Neutral` to trigger `edit_interaction`, or ask for
  follow-up suggestions once an interaction is logged to trigger `suggest_followups`. Use the
  "Summarize from Voice Note" button on the form to trigger `summarize_voice_note`.

## Switching Databases
`DATABASE_URL` controls the backend, and both drivers are already in `requirements.txt`.

**This submission runs on (default, matches the assignment spec):**
```
DATABASE_URL=postgresql://user:password@your-neon-host.neon.tech/hcp_crm?sslmode=require
```

**MySQL:**
```
DATABASE_URL=mysql+pymysql://user:password@localhost:3306/hcp_crm
```

**SQLite (local-only fallback, not spec-compliant):**
```
DATABASE_URL=sqlite:///./hcp_crm.db
```

Restart the backend after changing this value.