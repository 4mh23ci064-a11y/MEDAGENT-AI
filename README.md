# MedAgent AI — Intelligent Real-Time Healthcare Assistant

> **Tagline**: *"Your intelligent real-time healthcare companion."*

**MedAgent AI** is an advanced, production-style AI healthcare assistant web application designed to demonstrate state-of-the-art AI/ML engineering, real-time voice and text reasoning, clinical knowledge retrieval (RAG), 4-tier safety triage, laboratory report analysis, pharmacological interaction detection, multilingual translation, and clinician handoff summary generation.

Both frontend and backend are unified into a single service running at `http://127.0.0.1:8000`.

---

## Key Features

1. **🎙 Real-Time Voice Agent with Low-Latency Sentence Streaming & Barge-In**:
   - Natural bi-directional voice conversation.
   - Low-latency WebSockets (`/api/voice/ws`) & Web Speech integration.
   - Sentence-by-sentence streaming for < 500ms TTS audio start latency.
   - Dynamic canvas-rendered **Voice Orb** visualizer with real-time frequency waveforms.
   - **Barge-In / Interruption Support**: Automatic microphone RMS voice activity detection (VAD) immediately interrupts AI speech synthesis.

2. **💬 Evidence-Grounded Real-Time Streaming AI Chat**:
   - Live token streaming via Server-Sent Events (`/api/chat/stream`).
   - Diagnostic inquiry with structured follow-up questions.
   - Voice playback (TTS) on any response.
   - Collapsible **"Why this information?"** explainability card (identifies symptoms considered, grounded evidence, and triage rationale).
   - Expandable **Verified Medical Sources** citing NIH, WHO, CDC, FDA, and MedlinePlus references.

3. **🛡 Safety-Aware 4-Tier Clinical Triage**:
   - 🟢 **General Health Information**: Wellness, physiology, lifestyle guidance.
   - 🟡 **Contact Healthcare Professional**: Persistent non-acute symptoms.
   - 🟠 **Prompt Medical Evaluation**: Same-day urgent clinic evaluation recommended.
   - 🔴 **Potential Emergency**: Acute red flags (chest pressure, stroke signs, severe dyspnea, anaphylaxis) trigger prominent emergency warning banners and instant speed-dial action for **911 / 112 / 108**.

4. **📄 Medical Report & Lab Analyzer**:
   - Structured table analysis of laboratory panels (Complete Blood Count, Lipid Profile, Metabolic Panel, Thyroid Panel).
   - Value comparison against standard reference intervals with status flags (Within range, Borderline, Low, Elevated, Critical).
   - Plain-language clinical explanation and targeted questions for your physician.

5. **💊 Medication Explorer & Interaction Checker**:
   - Monograph search (Generic names, brand names, drug class, mechanism, side effects, precautions).
   - Proactive multi-drug interaction checking with severity warnings.

6. **📋 Doctor Handoff Summary (SBAR Format)**:
   - Automated generation of structured **SBAR** (Situation, Background, Assessment, Recommendation) briefs.
   - Printable and PDF-exportable layout for doctor appointments.

7. **🌐 Multilingual Support**:
   - Full localization and voice synthesis support for:
     - **English**
     - **Kannada (ಕನ್ನಡ)**
     - **Hindi (हिन्दी)**
     - **Tamil (தமிழ்)**
     - **Telugu (తెలుగు)**
     - **Malayalam (മലയാളം)**

8. **📊 Admin & Telemetry Dashboard**:
   - Operational KPIs: Total conversations, voice minutes, RAG citations count, triage distribution, 24h latency trends, and system health status.

9. **🧪 Interactive Demo Mode Showcase**:
   - 4 one-click clinical scenarios ready for instant portfolio demonstration:
     1. Headache follow-up & migraine triage
     2. Abnormal CBC & metabolic blood report analysis
     3. Dangerous Drug Interaction (Warfarin + Ibuprofen)
     4. Emergency Chest Pain cardiac triage escalation

---

## Quick Start (Single Unified Server)

The entire application runs as a single unified service hosting both the React UI and backend APIs/WebSockets.

### Option 1: Double-Click (Easiest on Windows)
Double-click `start.bat` in the project root folder. It will check dependencies, launch the server, and automatically open `http://127.0.0.1:8000` in your browser.

### Option 2: Python Command
```powershell
python run.py
```

### Option 3: PowerShell Script
```powershell
.\start.ps1
```

---

## Access Endpoints

- **Unified Web Application UI**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive API Documentation**: [http://127.0.0.1:8000/api/docs](http://127.0.0.1:8000/api/docs)
- **Backend Health Check**: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

---

## Medical Disclaimer

MedAgent AI provides general health information and is not a substitute for a licensed healthcare professional. It does not diagnose medical conditions or prescribe treatment. For medical emergencies, immediately contact emergency services (911 / 112 / 108).
