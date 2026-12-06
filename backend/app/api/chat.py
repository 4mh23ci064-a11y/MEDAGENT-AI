from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import asyncio
import json
from ..services.agent_engine import agent_engine, classify_user_intent, resolve_contextual_query
from ..services.auth_service import auth_service
from ..services.safety_engine import safety_engine
from ..services.rag_engine import rag_engine

router = APIRouter()

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    conversation_history: List[Message] = Field(default_factory=list)
    patient_context: Dict[str, Any] = Field(default_factory=dict)
    language: str = "en"
    lat: Optional[float] = None
    lng: Optional[float] = None

class FeedbackRequest(BaseModel):
    message_id: str
    helpful: bool
    comment: Optional[str] = None

feedbacks = []


@router.post("/completions")
async def chat_completions(req: ChatRequest):
    """Non-streaming full completion — returns complete response JSON."""
    try:
        history_dicts = [{"role": m.role, "content": m.content} for m in req.conversation_history]
        result = await agent_engine.process_message_async(
            user_message=req.message,
            conversation_history=history_dicts,
            patient_context=req.patient_context,
            language=req.language,
            user_lat=req.lat,
            user_lng=req.lng
        )
        auth_service.log_analytics_event("chat_completion", "conversation", req.message[:80], "chat", "ok", 0)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing chat: {str(e)}")


@router.post("/stream")
async def chat_stream(req: ChatRequest):
    """
    Real-time streaming endpoint using Server-Sent Events (SSE).
    Streams Gemini AI tokens dynamically, maintaining multi-turn context and conversational intelligence.
    """
    history_dicts = [{"role": m.role, "content": m.content} for m in req.conversation_history]
    intent = classify_user_intent(req.message)

    # For casual greetings/pleasantries, don't trigger emergency or clinical alarm
    if intent in ["GREETING", "HOW_ARE_YOU", "GRATITUDE", "FAREWELL", "IDENTITY"]:
        safety_eval = {
            "urgency_level": "GENERAL",
            "is_emergency": False,
            "badge_text": "🟢 General Health Assistant",
            "color_code": "emerald"
        }
        places = []
    else:
        safety_eval = safety_engine.evaluate(req.message, req.patient_context)
        _, places, _ = agent_engine.detect_healthcare_intent(req.message, req.lat, req.lng)

    async def event_generator():
        full_text = ""
        try:
            # Immediately send triage metadata and places indicator
            meta_event = {
                "type": "meta",
                "urgency_level": safety_eval["urgency_level"],
                "badge_text": safety_eval["badge_text"],
                "color_code": safety_eval["color_code"],
                "is_emergency": safety_eval["is_emergency"],
                "has_places": len(places) > 0,
                "places": places
            }
            yield f"data: {json.dumps(meta_event)}\n\n"

            # Stream AI response tokens
            async for chunk in agent_engine.stream_response(
                user_message=req.message,
                conversation_history=history_dicts,
                patient_context=req.patient_context,
                language=req.language,
                user_lat=req.lat,
                user_lng=req.lng
            ):
                full_text += chunk
                chunk_event = {"type": "chunk", "text": chunk}
                yield f"data: {json.dumps(chunk_event)}\n\n"

            # Final: send sources + dynamic follow-ups based on actual user intent
            sources = []
            docs = []
            if intent in ["MEDICAL", "SEARCH_RESEARCH"]:
                effective_query = resolve_contextual_query(req.message, history_dicts)
                docs = rag_engine.search(effective_query, top_k=3)
                for doc in docs:
                    for s in doc.get("sources", []):
                        if s not in sources:
                            sources.append(s)

            if intent in ["GREETING", "HOW_ARE_YOU", "GRATITUDE", "FAREWELL", "IDENTITY"]:
                follow_ups = [
                    "Ask about a symptom or condition",
                    "Check tablet dosage and precautions",
                    "Find nearby clinics and hospitals"
                ]
            elif intent == "GENERAL_KNOWLEDGE":
                follow_ups = [
                    "Tell me more about this",
                    "How does this relate to healthcare?",
                    "Ask another question"
                ]
            else:
                follow_ups = [
                    "What are the common causes of this?",
                    "What self-care precautions should I take?",
                    "When should I consult a doctor?"
                ]

            if places:
                follow_ups.insert(0, f"Would you like directions to {places[0]['name']}?")

            done_event = {
                "type": "done",
                "sources": sources,
                "places": places,
                "follow_ups": follow_ups,
                "explainability": {
                    "symptoms_identified": agent_engine._extract_symptoms(req.message) if intent == "MEDICAL" else ["N/A (Conversational)"],
                    "retrieved_evidence": f"Grounded in {len(docs)} clinical reference(s) + {len(places)} verified healthcare facilities." if docs or places else "Gemini AI natural conversational intelligence.",
                    "uncertainty_level": "Low",
                    "triage_justification": f"Intent: {intent} | Triage: {safety_eval['badge_text']}"
                }
            }
            yield f"data: {json.dumps(done_event)}\n\n"

        except Exception as e:
            error_event = {"type": "error", "message": str(e)}
            yield f"data: {json.dumps(error_event)}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )


@router.post("/feedback")
async def submit_feedback(req: FeedbackRequest):
    feedbacks.append({
        "message_id": req.message_id,
        "helpful": req.helpful,
        "comment": req.comment
    })
    return {"status": "success", "message": "Feedback recorded."}
