from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from . import models, schemas
from .database import get_db
from .agent import run_agent, summarize_voice_note, suggest_followups

router = APIRouter()


@router.get("/interactions", response_model=List[schemas.InteractionOut])
def list_interactions(db: Session = Depends(get_db)):
    return db.query(models.Interaction).order_by(models.Interaction.created_at.desc()).all()


@router.post("/interactions", response_model=schemas.InteractionOut)
def create_interaction(payload: schemas.InteractionCreate, db: Session = Depends(get_db)):
    record = models.Interaction(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/interactions/{interaction_id}", response_model=schemas.InteractionOut)
def get_interaction(interaction_id: int, db: Session = Depends(get_db)):
    record = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Interaction not found")
    return record


@router.put("/interactions/{interaction_id}", response_model=schemas.InteractionOut)
def update_interaction(interaction_id: int, payload: schemas.InteractionUpdate, db: Session = Depends(get_db)):
    record = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Interaction not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/interactions/{interaction_id}")
def delete_interaction(interaction_id: int, db: Session = Depends(get_db)):
    record = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Interaction not found")
    db.delete(record)
    db.commit()
    return {"status": "deleted"}


@router.post("/chat", response_model=schemas.ChatResponse)
def chat(payload: schemas.ChatRequest):
    result = run_agent(payload.message)
    return schemas.ChatResponse(reply=result["reply"], tool_calls=result["tool_calls"])


@router.post("/voice-note/summarize")
def voice_note_summarize(payload: schemas.VoiceNoteRequest):
    summary = summarize_voice_note.invoke({"transcript": payload.transcript})
    return {"summary": summary}


@router.get("/interactions/{interaction_id}/followups")
def get_followups(interaction_id: int, db: Session = Depends(get_db)):
    record = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Interaction not found")
    result = suggest_followups.invoke({
        "hcp_name": record.hcp_name,
        "topics_discussed": record.topics_discussed,
        "sentiment": record.sentiment,
    })
    lines = [l.strip("-• ").strip() for l in result.split("\n") if l.strip()]
    record.suggested_followups = lines
    db.commit()
    return {"suggested_followups": lines}
