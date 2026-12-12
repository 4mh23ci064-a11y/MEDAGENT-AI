from fastapi import APIRouter, WebSocket, WebSocketDisconnect, UploadFile, File, Form, HTTPException, Response
from pydantic import BaseModel, Field
from typing import Literal
import io
import wave
import json
import asyncio
import re
from typing import Dict, Any, Optional
from ..services.agent_engine import agent_engine, classify_user_intent
from ..services.safety_engine import safety_engine
from ..services.maps_service import maps_service, DEFAULT_BANGALORE_COORDS

router = APIRouter()


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str = Form(default="en")
):
    """
    Receive raw audio (webm/wav/ogg) from browser MediaRecorder
    and return transcription text via Gemini.
    This is the fallback for when Web Speech API is unavailable (IDE/sandbox).
    """
    try:
        audio_bytes = await file.read()
        if not audio_bytes or len(audio_bytes) < 500:
            return {"transcript": "", "error": None}

        client = agent_engine._gemini_client
        if not client:
            return {"transcript": "", "error": "AI not initialised"}

        from google.genai import types as genai_types

        mime = file.content_type or "audio/webm"
        # Normalise MIME — Gemini only accepts a small set
        if "ogg" in mime:
            mime = "audio/ogg"
        elif "wav" in mime or "wave" in mime:
            mime = "audio/wav"
        elif "mp4" in mime or "mpeg" in mime:
            mime = "audio/mp4"
        else:
            mime = "audio/webm"

        lang_names = {
            "en": "English", "kn": "Kannada", "hi": "Hindi",
            "ta": "Tamil", "te": "Telugu", "ml": "Malayalam"
        }
        lang_name = lang_names.get(language, "English")

        part = genai_types.Part.from_bytes(data=audio_bytes, mime_type=mime)
        prompt = (
            f"Transcribe the following spoken audio accurately. "
            f"The speaker may speak in {lang_name} or Indian English, and may mention medical terms, symptoms, or medicine names "
            f"(such as Paracetamol, Dolo 650, Metformin, Azithromycin, hemoglobin, dengue, blood pressure). "
            f"Use proper punctuation and preserve the speaker's exact intended question without adding explanations or timestamps. "
            f"If the audio is silent, background noise only, or contains no intelligible speech, return exactly: SILENCE"
        )

        resp = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=[part, prompt]
        )

        text = (resp.text or "").strip()
        # Discard common non-speech responses
        if (not text
                or text.upper() == "SILENCE"
                or text.startswith("0:")
                or len(text) < 2
                or text.lower() in ("...", "none", "null", "(silence)", "[silence]")):
            return {"transcript": "", "error": None}

        return {"transcript": text, "error": None}

    except Exception as e:
        err_str = str(e)
        print(f"[Voice Transcribe] Error: {err_str}")
        return {"transcript": "", "error": err_str}


class MobileVoiceSynthesisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1800)
    language: Literal["en", "kn", "hi", "ta", "te", "ml"] = "en"
    gender: Literal["male", "female"] = "female"


@router.post("/synthesize")
async def synthesize_mobile_voice(payload: MobileVoiceSynthesisRequest):
    """
    Server-side mobile TTS using fixed, gender-labelled Gemini voices.
    The Gemini API key remains server-side; desktop speech synthesis is unchanged.
    """
    text_to_speak = payload.text.strip()
    if not text_to_speak:
        raise HTTPException(status_code=400, detail="Speech text is empty.")

    client = agent_engine._gemini_client
    if not client:
        raise HTTPException(status_code=503, detail="Mobile voice synthesis is not configured.")

    # Voice choices are based on Google's published Gemini-TTS voice catalogue.
    # Charon is listed as male and Kore as female.
    voice_name = "Charon" if payload.gender == "male" else "Kore"
    language_codes = {
        "en": "en-IN",
        "kn": "kn-IN",
        "hi": "hi-IN",
        "ta": "ta-IN",
        "te": "te-IN",
        "ml": "ml-IN",
    }
    language_code = language_codes[payload.language]

    try:
        from google.genai import types as genai_types

        config = genai_types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=genai_types.SpeechConfig(
                language_code=language_code,
                voice_config=genai_types.VoiceConfig(
                    prebuilt_voice_config=genai_types.PrebuiltVoiceConfig(
                        voice_name=voice_name
                    )
                ),
            ),
        )

        response = await asyncio.to_thread(
            client.models.generate_content,
            model="gemini-3.8-flash-tts",
            contents=[{
                "role": "user",
                "parts": [{
                    "text": (
                        "Read the following text exactly as written. Do not summarize, "
                        "translate, add words, or omit any words.\n\n"
                        + text_to_speak
                    )
                }],
            }],
            config=config,
        )

        audio_data = None
        audio_mime = "audio/wav"
        for candidate in (response.candidates or []):
            content = getattr(candidate, "content", None)
            for part in (getattr(content, "parts", None) or []):
                inline_data = getattr(part, "inline_data", None)
                if inline_data and getattr(inline_data, "data", None):
                    audio_data = inline_data.data
                    audio_mime = (getattr(inline_data, "mime_type", None) or "audio/wav").lower()
                    break
            if audio_data:
                break

        if not audio_data:
            raise RuntimeError("Gemini TTS returned no audio data.")

        # Gemini TTS unary output is normally WAV. Handle headerless PCM safely
        # if a model response reports a PCM MIME type.
        if "pcm" in audio_mime and "wav" not in audio_mime:
            wav_buffer = io.BytesIO()
            with wave.open(wav_buffer, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)
                wav_file.setframerate(24000)
                wav_file.writeframes(audio_data)
            audio_data = wav_buffer.getvalue()

        return Response(
            content=audio_data,
            media_type="audio/wav",
            headers={"Cache-Control": "no-store", "X-Voice-Engine": "gemini-tts"},
        )

    except HTTPException:
        raise
    except Exception as exc:
        print(f"[Mobile TTS] Synthesis failed ({payload.language}, {payload.gender}): {exc}")
        raise HTTPException(
            status_code=502,
            detail="Mobile voice generation failed. Please tap Listen Now and try again.",
        )

voice_sessions_active = 0
voice_sessions_total = 0


def split_into_sentences(text: str):
    """Split text into sentences for natural low-latency TTS streaming."""
    # Protect common honorifics and abbreviations from causing sentence splits
    cleaned = re.sub(r'\b(Dr|Mr|Mrs|Ms|Prof|vs|etc|e\.g|i\.e)\.\s+', r'\1_DOT_ ', text)
    chunks = re.split(r'(?<=[.!?])\s+|\n+', cleaned.strip())
    result = []
    for s in chunks:
        s = s.replace('_DOT_', '.').strip()
        if s and len(s) > 1:
            result.append(s)
    return result


@router.websocket("/ws")
async def voice_websocket_endpoint(websocket: WebSocket):
    global voice_sessions_active, voice_sessions_total
    await websocket.accept()
    voice_sessions_active += 1
    voice_sessions_total += 1

    current_task = None
    language = "en"
    patient_context = {}
    conversation_history = []
    user_coords = {"lat": DEFAULT_BANGALORE_COORDS["lat"], "lng": DEFAULT_BANGALORE_COORDS["lng"]}

    try:
        await websocket.send_json({
            "type": "connection_status",
            "status": "connected",
            "message": "Cheeku AI real-time voice & location stream active on infiHeal AI."
        })

        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            msg_type = message.get("type")

            # ── Barge-in / Interrupt ─────────────────────────────────────────
            if msg_type in ("barge_in", "interrupt"):
                if current_task and not current_task.done():
                    current_task.cancel()
                    try:
                        await current_task
                    except asyncio.CancelledError:
                        pass
                current_task = None
                await websocket.send_json({
                    "type": "barge_in_acknowledged",
                    "state": "listening"
                })
                continue

            # ── Session Configuration & Location ─────────────────────────────
            if msg_type == "configure":
                language = message.get("language", "en")
                patient_context = message.get("patient_context", {})
                if "lat" in message and "lng" in message:
                    user_coords["lat"] = float(message["lat"])
                    user_coords["lng"] = float(message["lng"])
                await websocket.send_json({"type": "configured", "language": language, "location": user_coords})
                continue

            if msg_type == "update_location":
                if "lat" in message and "lng" in message:
                    user_coords["lat"] = float(message["lat"])
                    user_coords["lng"] = float(message["lng"])
                    await websocket.send_json({"type": "location_updated", "location": user_coords})
                continue

            if msg_type == "user_speech_final":
                user_transcript = message.get("transcript", "").strip()
                if not user_transcript:
                    continue
                if "language" in message and message["language"]:
                    language = message["language"]


                # Update location if sent with this turn
                if "lat" in message and "lng" in message:
                    try:
                        user_coords["lat"] = float(message["lat"])
                        user_coords["lng"] = float(message["lng"])
                    except (ValueError, TypeError):
                        pass

                # Intent classification & conditional clinical screening (parity with text chatbot)
                intent = classify_user_intent(user_transcript)
                is_casual = intent in ("GREETING", "HOW_ARE_YOU", "GRATITUDE", "FAREWELL", "IDENTITY")
                safety_quick = (
                    {"is_emergency": False, "urgency_level": "GENERAL", "badge_text": "🟢 General Health Information"}
                    if is_casual
                    else safety_engine.evaluate(user_transcript, patient_context)
                )

                # Check for healthcare location intent
                is_loc, places, summary_type = agent_engine.detect_healthcare_intent(
                    user_transcript, user_coords["lat"], user_coords["lng"]
                )

                await websocket.send_json({
                    "type": "state_change",
                    "state": "thinking",
                    "user_transcript": user_transcript
                })

                if safety_quick["is_emergency"]:
                    await websocket.send_json({
                        "type": "emergency_alert",
                        "is_emergency": True,
                        "badge_text": safety_quick["badge_text"],
                        "urgency_level": safety_quick["urgency_level"]
                    })

                # If places found, push places immediately to the client
                if is_loc and places:
                    await websocket.send_json({
                        "type": "agent_places_ready",
                        "places": places,
                        "query_summary": summary_type
                    })

                async def process_and_stream():
                    nonlocal conversation_history
                    full_text = ""
                    sources = []

                    try:
                        await websocket.send_json({
                            "type": "state_change",
                            "state": "speaking",
                            "urgency_level": safety_quick["urgency_level"],
                            "badge_text": safety_quick["badge_text"],
                            "is_emergency": safety_quick["is_emergency"]
                        })

                        # Stream sentence-by-sentence for natural, low-latency TTS
                        sentence_buffer = ""
                        async for chunk in agent_engine.stream_response(
                            user_message=user_transcript,
                            conversation_history=conversation_history,
                            patient_context=patient_context,
                            language=language,
                            user_lat=user_coords["lat"],
                            user_lng=user_coords["lng"]
                        ):
                            full_text += chunk
                            sentence_buffer += chunk

                            sentences = split_into_sentences(sentence_buffer)
                            if len(sentences) > 1:
                                for sent in sentences[:-1]:
                                    if sent.strip():
                                        await websocket.send_json({
                                            "type": "agent_sentence_ready",
                                            "sentence": sent.strip(),
                                            "full_text_so_far": full_text
                                        })
                                sentence_buffer = sentences[-1]

                        if sentence_buffer.strip():
                            await websocket.send_json({
                                "type": "agent_sentence_ready",
                                "sentence": sentence_buffer.strip(),
                                "full_text_so_far": full_text
                            })

                        # Sources & dynamic follow-ups (only for medical/research intents)
                        if not is_casual:
                            from ..services.rag_engine import rag_engine
                            docs = rag_engine.search(user_transcript, top_k=3)
                            for doc in docs:
                                for s in doc.get("sources", []):
                                    if s not in sources:
                                        sources.append(s)
                            follow_ups = [
                                "Would you like to know warning signs to watch for?",
                                "How long have you had these symptoms?",
                                "Would you like to find nearby clinics or doctors?"
                            ]
                        else:
                            follow_ups = [
                                "How can I assist with your health today?",
                                "Ask about any symptom, lab report, or medication."
                            ]

                        await websocket.send_json({
                            "type": "agent_speech_complete",
                            "full_text": full_text.strip(),
                            "sources": sources,
                            "places": places,
                            "follow_ups": follow_ups,
                            "state": "listening"
                        })

                        conversation_history.append({"role": "user", "content": user_transcript})
                        conversation_history.append({"role": "assistant", "content": full_text.strip()})
                        if len(conversation_history) > 20:
                            conversation_history = conversation_history[-20:]

                    except asyncio.CancelledError:
                        if full_text:
                            await websocket.send_json({
                                "type": "agent_interrupted",
                                "partial_text": full_text.strip(),
                                "state": "listening"
                            })
                    except Exception as err:
                        try:
                            await websocket.send_json({
                                "type": "error",
                                "message": f"Processing error: {str(err)}",
                                "state": "listening"
                            })
                        except Exception:
                            pass

                current_task = asyncio.create_task(process_and_stream())

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"Voice WS exception: {e}")
    finally:
        voice_sessions_active = max(0, voice_sessions_active - 1)
        if current_task and not current_task.done():
            current_task.cancel()
