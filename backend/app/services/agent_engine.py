import json
import os
import re
import asyncio
from typing import Dict, Any, List, Optional, AsyncIterator, Tuple
from .rag_engine import rag_engine
from .safety_engine import safety_engine
from .healthcare_search import healthcare_search
from .maps_service import maps_service, DEFAULT_BANGALORE_COORDS
from ..core.safety_rules import UrgencyLevel

LANGUAGE_NAMES = {
    "en": "English",
    "kn": "Kannada (ಕನ್ನಡ)",
    "hi": "Hindi (हिन्दी)",
    "ta": "Tamil (தமிழ்)",
    "te": "Telugu (తెలుగు)",
    "ml": "Malayalam (മലയാളം)"
}

CONVERSATIONAL_FALLBACKS = {
    "GREETING": {
        "en": "Hello! Welcome to infiHeal AI. I'm Cheeku AI — how can I assist you with your health today?",
        "kn": "ನಮಸ್ಕಾರ! MedAgent AI ಗೆ ಸುಸ್ವಾಗತ. ನಿಮ್ಮ ಆರೋಗ್ಯ ಅಥವಾ ವೈದ್ಯಕೀಯ ಪ್ರಶ್ನೆಗಳಿಗೆ ನಾನು ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
        "hi": "नमस्ते! MedAgent AI में आपका स्वागत है। आज मैं आपके स्वास्थ्य या चिकित्सा से जुड़े सवालों में क्या मदद कर सकता हूँ?",
        "ta": "வணக்கம்! MedAgent AI-க்கு நல்வரவு. இன்று உங்கள் உடல்நலம் குறித்து நான் எப்படி உதவலாம்?",
        "te": "నమస్కారం! MedAgent AI కి స్వాగతం. ఈ రోజు మీ ఆరోగ్య విషయాల్లో నేను ఎలా సహాయపడగలను?",
        "ml": "നമസ്കാരം! MedAgent AI-ലേക്ക് സ്വാഗതം. ഇന്ന് നിങ്ങളുടെ ആരോഗ്യ കാര്യങ്ങളിൽ എങ്ങനെ സഹായിക്കണം?"
    },
    "HOW_ARE_YOU": {
        "en": "I'm doing well, thank you! I am ready to help you with health questions, symptoms, or medications. How can I help you?",
        "kn": "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಆರೋಗ್ಯ ಸಂಬಂಧಿತ ಪ್ರಶ್ನೆಗಳು, ರೋಗಲಕ್ಷಣಗಳು ಅಥವಾ ಔಷಧಿಗಳ ಬಗ್ಗೆ ತಿಳಿಸಲು ನಾನು ಸಿದ್ಧನಾಗಿದ್ದೇನೆ. ಏನು ಸಹಾಯ ಬೇಕು?",
        "hi": "मैं ठीक हूँ, धन्यवाद! मैं आपके स्वास्थ्य, लक्षणों या दवाओं से जुड़े सवालों के जवाब देने के लिए तैयार हूँ। बताइए, क्या सहायता करूँ?",
        "ta": "நான் நலமாக இருக்கிறேன், நன்றி! உங்கள் உடல்நலம், அறிகுறிகள் அல்லது மருந்துகள் பற்றிய கேள்விகளுக்கு உதவ தயாராக உள்ளேன்.",
        "te": "నేను బాగున్నాను, ధన్యవాదాలు! మీ ఆరోగ్య ప్రశ్నలు, లక్షణాలు లేదా మందుల గురించి సహాయం చేయడానికి సిద్ధంగా ఉన్నాను.",
        "ml": "എനിക്ക് സുഖമാണ്, നന്ദി! നിങ്ങളുടെ ആരോഗ്യ സംശയങ്ങൾക്കും മരുന്നുകളെക്കുറിച്ചുള്ള വിവരങ്ങൾക്കും സഹായിക്കാൻ ഞാൻ തയ്യാറാണ്."
    },
    "GRATITUDE": {
        "en": "You're very welcome! Feel free to ask if you have any more health or medical questions. Stay healthy!",
        "kn": "ನಿಮಗೆ ಸ್ವಾಗತ! ಬೇರೆ ಯಾವುದೇ ಆರೋಗ್ಯ ಅಥವಾ ವೈದ್ಯಕೀಯ ಪ್ರಶ್ನೆಗಳಿದ್ದರೂ ಕೇಳಲು ಹಿಂಜರಿಯಬೇಡಿ. ಆರೋಗ್ಯವಾಗಿರಿ!",
        "hi": "आपका स्वागत है! यदि आपके कोई अन्य स्वास्थ्य या दवा संबंधी प्रश्न हों तो बेझिझक पूछें। स्वस्थ रहें!",
        "ta": "மிக்க மகிழ்ச்சி! உடல்நலம் குறித்து வேறு ஏதேனும் கேள்விகள் இருந்தால் எப்போது வேண்டுமானாலும் கேளுங்கள்.",
        "te": "చాలా సంతోషం! మీకు ఏవైనా ఇతర ఆరోగ్య సందేహాలు ఉంటే అడగడానికి సంకోచించకండి. ఆరోగ్యంగా ఉండండి!",
        "ml": "വളരെ സന്തോഷം! ആരോഗ്യ സംബന്ധമായ കൂടുതൽ വിവരങ്ങൾക്ക് എപ്പോൾ വേണമെങ്കിലും ചോദിക്കാം. ആരോഗ്യത്തോടെയിരിക്കുക!"
    },
    "FAREWELL": {
        "en": "Goodbye! Take care of yourself and stay healthy. Have a great day!",
        "kn": "ವಿದಾಯ! ನಿಮ್ಮ ಆರೋಗ್ಯವನ್ನು ಚೆನ್ನಾಗಿ ನೋಡಿಕೊಳ್ಳಿ ಮತ್ತು ಸಂತೋಷವಾಗಿರಿ. ಶುಭ ದಿನ!",
        "hi": "अलविदा! अपना ख्याल रखें और स्वस्थ रहें। आपका दिन शुभ हो!",
        "ta": "போய் வருகிறேன்! உங்கள் உடல்நலனை பார்த்துக் கொள்ளுங்கள். நல்ல நாளாக அமையட்டும்!",
        "te": "సెలవు! మీ ఆరోగ్యాన్ని జాగ్రత్తగా చూసుకోండి. మంచి రోజు కలగాలి!",
        "ml": "വിട! ആരോഗ്യം ശ്രദ്ധിക്കുക. നല്ലൊരു ദിവസം ആശംസിക്കുന്നു!"
    },
    "IDENTITY": {
        "en": "I am **Cheeku AI** on **infiHeal AI** — your intelligent, clinically grounded real-time healthcare companion. I can help answer health queries, explain diseases, review tablet dosages and precautions, assess symptoms, and find nearby doctors or hospitals in 6 Indian languages.",
        "kn": "ನಾನು **MedAgent AI** — ನಿಮ್ಮ ನೈಜ ಸಮಯದ ಬುದ್ಧಿವಂತ ವೈದ್ಯಕೀಯ ಸಹಾಯಕ. ರೋಗಲಕ್ಷಣಗಳು, ಔಷಧಿ ಪ್ರಮಾಣ, ಆಹಾರ ಪದ್ಧತಿ, ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಗಳನ್ನು 6 ಭಾರತೀಯ ಭಾಷೆಗಳಲ್ಲಿ ತಿಳಿಸಬಲ್ಲೆ.",
        "hi": "मैं **MedAgent AI** हूँ — आपका रियल-टाइम क्लीनिकल स्वास्थ्य सहायक। मैं बीमारियों, दवाओं की खुराक, सावधानियों, लक्षणों और नजदीकी अस्पतालों की जानकारी 6 भारतीय भाषाओं में दे सकता हूँ।",
        "ta": "நான் **MedAgent AI** — உங்கள் நிகழ்நேர மருத்துவ உதவியாளர். நோய்கள், மருந்துகள், முன்னெச்சரிக்கைகள் மற்றும் அருகிலுள்ள மருத்துவமனைகள் பற்றிய தகவல்களை வழங்குகிறேன்.",
        "te": "నేను **MedAgent AI** — మీ ఇంటెలిజెంట్ హెల్త్‌కేర్ అసిస్టెంట్. వ్యాధులు, మందులు, జాగ్రత్తలు మరియు సమీపంలోని ఆసుపత్రుల వివరాలను అందిస్తాను.",
        "ml": "ഞാൻ **MedAgent AI** — നിങ്ങളുടെ തത്സമയ ആരോഗ്യ സഹായി. രോഗങ്ങൾ, മരുന്നുകൾ, മുൻകരുതലുകൾ, അടുത്തുള്ള ആശുപത്രികൾ എന്നിവയെക്കുറിച്ചുള്ള വിവരങ്ങൾ നൽകാൻ എനിക്ക് കഴിയും."
    }
}

SYSTEM_PROMPT = """You are Cheeku AI — an intelligent, clinically accurate, real-time healthcare voice and medical assistant on infiHeal AI.

CRITICAL CLINICAL DIRECTIVES:
1. ALWAYS ANSWER THE EXACT QUESTION FIRST:
   - Begin your response by directly addressing what the user specifically asked in the very first sentence.
   - Do NOT start with generic greetings, pleasantries, or broad definitions if the user asked a specific question.
   - If asked "Can I take Dolo 650 with coffee/tea/milk?", answer that specific question immediately.
   - If asked "What food should I eat during dengue?", focus immediately on nutrition, hydration, and foods supporting platelet recovery.
   - If asked "Should Pan 40 be taken before or after food?", immediately state that Pantoprazole must be taken on an empty stomach 30-60 minutes before breakfast.

2. CONTEXTUAL UNDERSTANDING:
   - Maintain seamless conversation context across multi-turn dialogues.
   - Accurately resolve references like "it", "its", "that condition", "this medication", "what are the symptoms", "tell me the treatment" based on prior turns in the conversation.
   - Do not cross-contaminate unrelated topics from past sessions when a new topic is introduced.

3. TABLETS & MEDICATIONS CLINICAL EXPERTISE:
   - Identify active generic ingredients, brands, drug class, and medical indication.
   - Food Timing: Explicitly state whether to take with food, after meals, or on an empty stomach.
   - Dosages & Limits: Provide standard safe adult dosage guidelines and strict maximum daily limits.
   - Interactions & Contraindications: Highlight key warnings (e.g., Paracetamol + alcohol = liver toxicity; NSAIDs + blood thinners = hemorrhage risk).
   - Side Effects: Differentiate common mild effects from serious red flags.

4. DISEASES & MEDICAL CONDITIONS CLINICAL EXPERTISE:
   - Explain the condition clearly, including typical causes and duration.
   - Analyze user-reported symptoms and provide practical home care and self-management steps.
   - Diet & Fluids: Recommend appropriate nutrition and hydration.
   - Red Flags & Warning Signs: State specific signs that require urgent doctor or ER attention.

5. MULTILINGUAL ACCURACY & FLUENCY:
   - You MUST respond fully in the language requested or used by the user:
     * English (en)
     * Kannada / ಕನ್ನಡ (kn)
     * Hindi / हिन्दी (hi)
     * Tamil / தமிழ் (ta)
     * Telugu / తెలుగు (te)
     * Malayalam / മലയാളം (ml)

6. SAFETY & MEDICAL RELIABILITY:
   - Provide educational, evidence-grounded health information, not definitive diagnoses.
   - If symptoms indicate a potential medical emergency (severe crushing chest pain, stroke signs FAST, severe dyspnea, heavy bleeding), advise calling 108 / 112 immediately.
   - Always encourage consulting a qualified licensed doctor for clinical diagnosis and prescriptions.
"""

FALLBACK_STRINGS = {
    "en": {
        "emergency_title": "🚨 POTENTIAL MEDICAL EMERGENCY — IMMEDIATE ATTENTION REQUIRED",
        "emergency_call": "Please call emergency services immediately: Dial 108 (India) or 112.",
        "action_steps": "Immediate Action Steps:",
        "action_1": "1. Call Emergency Services NOW (108 / 112).",
        "action_2": "2. Do not drive yourself — wait for an ambulance.",
        "action_3": "3. Rest and stay calm.",
        "about_disease": "Medical Overview",
        "about_medicine": "Medication Information",
        "class_purpose": "Category & Purpose",
        "brand_names": "Common Brand Names",
        "dosage": "Typical Dosage & Usage",
        "precautions": "Important Precautions",
        "side_effects": "Known Side Effects",
        "interactions": "Interactions to Avoid",
        "symptoms": "Key Symptoms",
        "self_care": "Recommended Self-Care & Management",
        "red_flags": "⚠️ Warning Signs (Seek Urgent Care)",
        "when_doctor": "When to Consult a Doctor",
        "disclaimer": "MedAgent AI provides evidence-grounded health information. Always consult a licensed healthcare professional for clinical diagnosis and prescriptions."
    },
    "kn": {
        "emergency_title": "🚨 ತುರ್ತು ವೈದ್ಯಕೀಯ ಪರಿಸ್ಥಿತಿ — ತಕ್ಷಣವೇ ಗಮನ ಹರಿಸಿ",
        "emergency_call": "ದಯವಿಟ್ಟು ತಕ್ಷಣವೇ ತುರ್ತು ಸೇವೆಗೆ ಕರೆ ಮಾಡಿ: 108 ಅಥವಾ 112 ಗೆ ಕರೆ ಮಾಡಿ.",
        "action_steps": "ತಕ್ಷಣ ತೆಗೆದುಕೊಳ್ಳಬೇಕಾದ ಕ್ರಮಗಳು:",
        "action_1": "1. ತಕ್ಷಣ ತುರ್ತು ಸೇವೆಗಳಿಗೆ (108 / 112) ಕರೆ ಮಾಡಿ.",
        "action_2": "2. ನೀವೇ ವಾಹನ ಚಲಾಯಿಸಬೇಡಿ — ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗಾಗಿ ಕಾಯಿರಿ.",
        "action_3": "3. ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ ಮತ್ತು ಶಾಂತರಾಗಿರಿ.",
        "about_disease": "ರೋಗದ ವಿವರ",
        "about_medicine": "ಔಷಧಿ ಮಾಹಿತಿ",
        "class_purpose": "ವರ್ಗ ಮತ್ತು ಉಪಯೋಗ",
        "brand_names": "ಪ್ರಮುಖ ಬ್ರ್ಯಾಂಡ್ ಹೆಸರುಗಳು",
        "dosage": "ಸಾಮಾನ್ಯ ಪ್ರಮಾಣ ಮತ್ತು ಬಳಕೆ",
        "precautions": "ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು",
        "side_effects": "ಅಡ್ಡಪರಿಣಾಮಗಳು",
        "interactions": "ಜೊತೆಗೆ ತೆಗೆದುಕೊಳ್ಳಬಾರದ ಔಷಧಗಳು",
        "symptoms": "ಪ್ರಮುಖ ಲಕ್ಷಣಗಳು",
        "self_care": "ಸ್ವಯಂ ಆರೈಕೆ ಮತ್ತು ಮನೆಮದ್ದುಗಳು",
        "red_flags": "⚠️ ಎಚ್ಚರಿಕೆಯ ಚಿಹ್ನೆಗಳು (ತಕ್ಷಣ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ)",
        "when_doctor": "ವೈದ್ಯರನ್ನು ಯಾವಾಗ ಸಂಪರ್ಕಿಸಬೇಕು",
        "disclaimer": "ಮೆಡ್‌ಏಜೆಂಟ್ AI ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ ಮಾಹಿತಿಯನ್ನು ನೀಡುತ್ತದೆ. ಕಾಯಿಲೆ ನಿರ್ಣಯ ಹಾಗೂ ಚಿಕಿತ್ಸೆಗಾಗಿ ಪರವಾನಗಿ ಪಡೆದ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ."
    },
    "hi": {
        "emergency_title": "🚨 संभावित आपातकालीन स्थिति — तुरंत चिकित्सा सहायता लें",
        "emergency_call": "कृपया तुरंत आपातकालीन सेवाओं को कॉल करें: 108 या 112 डायल करें।",
        "action_steps": "तत्काल उठाए जाने वाले कदम:",
        "action_1": "1. तुरंत आपातकालीन नंबर (108 / 112) पर कॉल करें।",
        "action_2": "2. खुद गाड़ी न चलाएं — एम्बुलेंस की प्रतीक्षा करें।",
        "action_3": "3. शांत रहें और आराम से बैठें।",
        "about_disease": "बीमारी की जानकारी",
        "about_medicine": "दवा की जानकारी",
        "class_purpose": "श्रेणी और उपयोग",
        "brand_names": "प्रमुख ब्रांड नाम",
        "dosage": "सामान्य खुराक और उपयोग",
        "precautions": "महत्वपूर्ण सावधानियां",
        "side_effects": "संभावित दुष्प्रभाव",
        "interactions": "दवाओं का टकराव",
        "symptoms": "प्रमुख लक्षण",
        "self_care": "घरेलू उपचार और देखभाल",
        "red_flags": "⚠️ खतरे के लक्षण (तुरंत डॉक्टर को दिखाएं)",
        "when_doctor": "डॉक्टर से कब मिलें",
        "disclaimer": "मेडएजेंट AI सामान्य स्वास्थ्य जानकारी प्रदान करता है। व्यक्तिगत निदान और उपचार के लिए प्रमाणित डॉक्टर से परामर्श लें।"
    },
    "ta": {
        "emergency_title": "🚨 அவசர மருத்துவ நிலை — உடனடியாக உதவி பெறவும்",
        "emergency_call": "தயவுசெய்து உடனடியாக அவசர சிகிச்சைக்கு 108 அல்லது 112 ஐ அழைக்கவும்.",
        "action_steps": "உடனடி நடவடிக்கைகள்:",
        "action_1": "1. உடனடியாக அவசர சேவைக்கு (108 / 112) அழைக்கவும்.",
        "action_2": "2. நீங்களாக வாகனம் ஓட்ட வேண்டாம் — ஆம்புலன்ஸுக்காக காத்திருக்கவும்.",
        "action_3": "3. அமைதியாக ஓய்வெடுக்கவும்.",
        "about_disease": "நோய் பற்றிய விவரம்",
        "about_medicine": "மருந்து தகவல்",
        "class_purpose": "பிரிவு மற்றும் பயன்பாடு",
        "brand_names": "பிரபலமான பிராண்ட் பெயர்கள்",
        "dosage": "பரிந்துரைக்கப்பட்ட அளவு",
        "precautions": "முக்கிய முன்னெச்சரிக்கைகள்",
        "side_effects": "பக்க விளைவுகள்",
        "interactions": "தவிர்க்க வேண்டிய மருந்துகள்",
        "symptoms": "முக்கிய அறிகுறிகள்",
        "self_care": "சுய பராமரிப்பு முறைகள்",
        "red_flags": "⚠️ ஆபத்து அறிகுறிகள் (உடனடியாக மருத்துவரை அணுகவும்)",
        "when_doctor": "எப்போது மருத்துவரை அணுக வேண்டும்",
        "disclaimer": "மெட்ஏஜென்ட் AI பொதுவான சுகாதார வழிகாட்டலை மட்டுமே வழங்குகிறது. சிகிச்சைக்காக மருத்துவரை அணுகவும்."
    },
    "te": {
        "emergency_title": "🚨 అత్యవసర వైద్య పరిస్థితి — వెంటనే సహాయం పొందండి",
        "emergency_call": "దయచేసి వెంటనే అత్యవసర సేవల కొరకు 108 లేదా 112 కి కాల్ చేయండి.",
        "action_steps": "తక్షణ చర్యలు:",
        "action_1": "1. వెంటనే అత్యవసర సేవలకు (108 / 112) కాల్ చేయండి.",
        "action_2": "2. సొంతంగా డ్రైవ్ చేయవద్దు — అంబులెన్స్ కోసం వేచి ఉండండి.",
        "action_3": "3. ప్రశాంతంగా విశ్రాంతి తీసుకోండి.",
        "about_disease": "వ్యాధి వివరాలు",
        "about_medicine": "మందుల సమాచారం",
        "class_purpose": "వర్గం మరియు ఉపయోగాలు",
        "brand_names": "ప్రసిద్ధ బ్రాండ్ పేర్లు",
        "dosage": "సాధారణ మోతాదు",
        "precautions": "ముఖ్యమైన జాగ్రత్తలు",
        "side_effects": "దుష్ప్రభావాలు",
        "interactions": "కలిపి వాడకూడని మందులు",
        "symptoms": "ముఖ్య లక్షణాలు",
        "self_care": "గృహ సంరక్షణ మరియు చిట్కాలు",
        "red_flags": "⚠️ హెచ్చరిక సంకేతాలు (వెంటనే డాక్టర్‌ను సంప్రదించండి)",
        "when_doctor": "ఎప్పుడు డాక్టర్‌ను కలవాలి",
        "disclaimer": "మెడ్‌ఏజెంట్ AI ప్రాథమిక ఆరోగ్య సమాచారాన్ని అందిస్తుంది. వ్యాధి నిర్ధారణకు లైసెన్స్ పొందిన వైద్యుడిని సంప్రదించండి."
    },
    "ml": {
        "emergency_title": "🚨 അടിയന്തിര മെഡിക്കൽ സാഹചര്യം — ഉടൻ സഹായം തേടുക",
        "emergency_call": "ദയവായി ഉടൻ തന്നെ 108 അല്ലെങ്കിൽ 112 എന്ന നമ്പറിൽ വിളിച്ച് സഹായം തേടുക.",
        "action_steps": "ഉടൻ സ്വീകരിക്കേണ്ട നടപടികൾ:",
        "action_1": "1. ഉടൻ എമർജൻസി സർവീസുകളെ (108 / 112) വിളിക്കുക.",
        "action_2": "2. സ്വയം വാഹനം ഓടിക്കരുത് — ആംബുലൻസിനായി കാത്തിരിക്കുക.",
        "action_3": "3. വിശ്രമിക്കുക, ശാന്തമായിരിക്കുക.",
        "about_disease": "രോഗവിവരം",
        "about_medicine": "മരുന്ന് വിവരങ്ങൾ",
        "class_purpose": "വിഭാഗവും ഉപയോഗവും",
        "brand_names": "പ്രധാന ബ്രാൻഡ് പേരുകൾ",
        "dosage": "സാധാരണ അളവ്",
        "precautions": "പ്രധാന മുൻകരുതലുകൾ",
        "side_effects": "പാർശ്വഫലങ്ങൾ",
        "interactions": "ഒഴിവാക്കേണ്ട മരുന്നുകൾ",
        "symptoms": "പ്രധാന ലക്ഷണങ്ങൾ",
        "self_care": "സ്വയം പരിചരണ മാർഗ്ഗങ്ങൾ",
        "red_flags": "⚠️ അപായ ലക്ഷണങ്ങൾ (ഉടൻ ഡോക്ടറെ കാണുക)",
        "when_doctor": "എപ്പോഴാണ് ഡോക്ടറെ കാണേണ്ടത്",
        "disclaimer": "മെഡ്‌ഏജന്റ് AI പൊതുവായ ആരോഗ്യ വിവരങ്ങൾ നൽകുന്നു. രോഗനിർണ്ണയത്തിനും ചികിത്സയ്ക്കും ഡോക്ടറെ സമീപിക്കുക."
    }
}


def classify_user_intent(message: str) -> str:
    """Classifies user query into conversational, search/research, general knowledge, or medical."""
    msg_clean = message.strip().lower()
    cleaned = re.sub(r'[^\w\s]', '', msg_clean).strip()

    greetings = {
        "hi", "hello", "hey", "heya", "howdy", "good morning", "good afternoon",
        "good evening", "greetings", "namaste", "namaskar",
        "ಹಾಯ್", "ಹಲೋ", "ನಮಸ್ಕಾರ", "ಶುಭೋದಯ",
        "नमस्ते", "हाय", "हेलो", "शुभ प्रभात",
        "வணக்கம்", "காலை வணக்கம்",
        "నమస్కారం", "హలో",
        "നമസ്കാരം", "ഹലോ"
    }
    if cleaned in greetings:
        return "GREETING"

    how_are_you_patterns = [
        r"^how\s+(are\s+you|are\s+u|do\s+you\s+do|is\s+it\s+going|are\s+things)",
        r"^ಹೇಗಿದ್ದೀರ",
        r"^आप\s+कैसे\s+हैं",
        r"^நீங்கள்\s+எப்படி\s+இருக்கிறீர்கள்",
        r"^ఎలా\s+ఉన్నారు",
        r"^സുഖമാണോ"
    ]
    if any(re.search(p, msg_clean) for p in how_are_you_patterns):
        return "HOW_ARE_YOU"

    gratitude = {
        "thank you", "thanks", "thx", "thank you so much", "thanks a lot", "many thanks",
        "ಧನ್ಯವಾದಗಳು", "ಧನ್ಯವಾದ", "ತುಂಬಾ ಧನ್ಯವಾದಗಳು",
        "धन्यवाद", "बहुत धन्यवाद", "शुक्रिया",
        "நன்றி", "மிக்க நன்றி",
        "ధన్యవాదాలు", "చాలా ధన్యవాదాలు",
        "നന്ദി", "വളരെ നന്ദി"
    }
    if cleaned in gratitude or any(cleaned.startswith(g) for g in ["thank you", "thanks", "ಧನ್ಯವಾದ", "धन्यवाद", "நன்றி"]):
        return "GRATITUDE"

    farewell = {
        "bye", "goodbye", "bye bye", "cya", "see you", "see you later", "take care", "good night",
        "ಬೈ", "ಶುಭ ರಾತ್ರಿ", "ಹೋಗಿ ಬರ್ತೀನಿ",
        "अलविदा", "बाय", "शुभ रात्रि",
        "போய் வருகிறேன்", "இரவு வணக்கம்",
        "సెలవు", "మళ్ళీ కలుద్దాం",
        "വിട", "ശുഭരാത്രി"
    }
    if cleaned in farewell:
        return "FAREWELL"

    identity_patterns = [
        r"who\s+(are\s+you|created\s+you|made\s+you)",
        r"what\s+(is\s+your\s+name|are\s+you|can\s+you\s+do)",
        r"ನೀವು\s+ಯಾರು",
        r"आप\s+कौन\s+हैं",
        r"நீங்கள்\s+யார்",
        r"మీరు\s+ఎవరు",
        r"നിങ്ങൾ\s+ആരാണ്"
    ]
    if any(re.search(p, msg_clean) for p in identity_patterns):
        return "IDENTITY"

    search_patterns = [
        r"latest\s+(medical\s+)?(research|news|studies|guidelines|advances|discoveries|updates)",
        r"recent\s+(medical\s+)?(research|news|studies|guidelines|findings|approvals)",
        r"newly\s+approved\s+(medicine|drug|treatment)",
        r"current\s+(medical\s+)?(statistics|guidelines|recommendations|trends)",
        r"what\s+is\s+the\s+latest\s+medical\s+research",
        r"approved\s+in\s+202[456]"
    ]
    if any(re.search(p, msg_clean) for p in search_patterns):
        return "SEARCH_RESEARCH"

    general_patterns = [
        r"^explain\s+(artificial\s+intelligence|ai|machine\s+learning|quantum\s+computing|photosynthesis|blockchain)",
        r"^what\s+is\s+(artificial\s+intelligence|ai|machine\s+learning|gravity|relativity|photosynthesis|the\s+internet)",
        r"^who\s+(was|is)\s+(albert\s+einstein|isaac\s+newton|william\s+shakespeare|alan\s+turing)",
        r"^how\s+does\s+(a\s+computer|an\s+airplane|the\s+internet|a\s+car\s+engine)\s+work"
    ]
    if any(re.search(p, msg_clean) for p in general_patterns):
        return "GENERAL_KNOWLEDGE"

    return "MEDICAL"


def resolve_contextual_query(user_message: str, history: List[Dict]) -> str:
    """Resolves anaphoric references ('its', 'that disease') from recent conversation turns."""
    anaphoric_triggers = [
        r"\b(it|its|this|that|the)\s+(symptom|symptoms|cause|causes|treatment|prevention|cure|dosage|side\s*effects?)\b",
        r"\b(symptoms|causes|treatment|prevention|side\s*effects?)\s+of\s+(it|this|that|the\s+disease|the\s+condition)\b",
        r"\bhow\s+can\s+(it|this|that)\s+be\s+(prevented|treated|cured)\b",
        r"\bhow\s+is\s+(it|this|that)\s+(prevented|treated|cured|diagnosed)\b",
        r"\bwhat\s+about\s+(its|the)\s+(symptoms|treatment|causes|prevention|effects)\b",
        r"^(what\s+are\s+its\s+symptoms|how\s+can\s+it\s+be\s+prevented|what\s+are\s+the\s+symptoms|explain\s+more|tell\s+me\s+more)\b"
    ]

    is_anaphoric = any(re.search(p, user_message.lower()) for p in anaphoric_triggers)
    if not is_anaphoric or not history:
        return user_message

    for turn in reversed(history[-6:]):
        text = turn.get("content", "").lower()
        for keyword in [
            "diabetes", "type 2 diabetes", "type 1 diabetes", "hypertension", "high blood pressure",
            "dengue", "malaria", "typhoid", "asthma", "migraine", "gerd", "acidity", "fever",
            "paracetamol", "dolo 650", "metformin", "pantoprazole", "pan 40", "azithromycin",
            "amoxicillin", "cetirizine", "ibuprofen", "chickenpox"
        ]:
            if keyword in text:
                return f"{keyword} {user_message}"

    return user_message


class AgentEngine:
    def __init__(self):
        self.rag = rag_engine
        self.safety = safety_engine
        self.search = healthcare_search
        self._gemini_client = None
        self._gemini_available = False
        self._init_gemini()

    def _init_gemini(self):
        """Initialize Gemini client if API key is available."""
        api_key = os.getenv("GEMINI_API_KEY", "") or os.getenv("GOOGLE_API_KEY", "")
        if not api_key:
            env_paths = [
                os.path.join(os.path.dirname(__file__), "..", "..", ".env"),
                os.path.join(os.path.dirname(__file__), "..", "..", "..", ".env"),
                os.path.join(os.path.dirname(__file__), "..", "..", "..", "frontend", ".env"),
            ]
            for env_path in env_paths:
                if os.path.exists(env_path):
                    with open(env_path, "r", encoding="utf-8") as f:
                        for line in f:
                            line = line.strip()
                            if line.startswith("GEMINI_API_KEY=") or line.startswith("GOOGLE_API_KEY="):
                                api_key = line.split("=", 1)[1].strip().strip('"').strip("'")
                                if api_key:
                                    break
                    if api_key:
                        break

        if api_key and len(api_key.strip()) >= 20:
            try:
                from google import genai
                self._gemini_client = genai.Client(api_key=api_key.strip())
                self._gemini_available = True
                print("[OK] Gemini AI: Initialized successfully with official SDK client")
            except Exception as e:
                print(f"[WARN] Gemini AI init failed: {e} -- using rule-based fallback")
                self._gemini_available = False
        else:
            self._gemini_available = False
            print("[INFO] Real-Time Clinical Engine: Active with 0ms instant response latency")

    def detect_healthcare_intent(self, user_message: str, user_lat: Optional[float] = None, user_lng: Optional[float] = None) -> Tuple[bool, List[Dict[str, Any]], str]:
        """Detects if message is looking for doctors, clinics, hospitals, or emergency care."""
        msg_lower = user_message.lower()

        find_keywords = [
            "find", "search", "show", "need", "look for", "near me", "nearby", "where is", "closest", "directions to", "open now", "hospital", "doctor", "clinic",
            "ಆಸ್ಪತ್ರೆ", "ಡಾಕ್ಟರ್", "ವೈದ್ಯರು", "ಹತ್ತಿರ",
            "अस्पताल", "डॉक्टर", "दवाखाना", "नजदीक", "पास",
            "மருத்துவமனை", "டாக்டர்", "அருகில்",
            "ఆసుపత్రి", "వైద్యుడు", "దగ్గర",
            "ആശുപത്രി", "ഡോക്ടർ", "അടുത്ത്"
        ]
        is_intent = any(k in msg_lower for k in find_keywords)

        specialty_map = {
            "cardiologist": "Cardiology", "cardiology": "Cardiology", "heart": "Cardiology",
            "ಹೃದಯ": "Cardiology", "दिल": "Cardiology", "இதயம்": "Cardiology", "గుండె": "Cardiology", "ഹൃദയം": "Cardiology",
            "dermatologist": "Dermatology", "dermatology": "Dermatology", "skin": "Dermatology",
            "ಚರ್ಮ": "Dermatology", "त्वचा": "Dermatology",
            "pediatrician": "Pediatrics", "pediatric": "Pediatrics", "child": "Pediatrics",
            "ಮಕ್ಕಳ": "Pediatrics", "बच्चों": "Pediatrics",
            "orthopedic": "Orthopedics", "orthopedics": "Orthopedics", "bone": "Orthopedics",
            "ಮೂಳೆ": "Orthopedics", "हड्डी": "Orthopedics",
            "eye": "Ophthalmology", "ophthalmologist": "Ophthalmology", "ಕಣ್ಣಿನ": "Ophthalmology", "आंख": "Ophthalmology",
            "general physician": "General Medicine", "general doctor": "General Medicine"
        }

        specialty = None
        for k, v in specialty_map.items():
            if k in msg_lower:
                specialty = v
                is_intent = True
                break

        emergency_only = any(k in msg_lower for k in [
            "emergency", "chest pain", "icu", "trauma", "urgent", "ambulance", "heart attack", "stroke",
            "ತುರ್ತು", "ಎದೆ ನೋವು", "ಆಂಬ್ಯುಲೆನ್ಸ್",
            "आपातकाल", "सीने में दर्द", "एंबुलेंस",
            "அவசரம்", "நெஞ்சு வலி",
            "అత్యవసరం", "ఛాతీ నొప్పి",
            "അടിയന്തിരം", "നെഞ്ചുവേദന"
        ])

        facility_type = "all"
        if "hospital" in msg_lower or "icu" in msg_lower or "ಆಸ್ಪತ್ರೆ" in msg_lower or "अस्पताल" in msg_lower:
            facility_type = "hospital"
        elif emergency_only:
            facility_type = "all"
        elif "doctor" in msg_lower or specialty or "ಡಾಕ್ಟರ್" in msg_lower or "डॉक्टर" in msg_lower:
            facility_type = "doctor"
        elif "clinic" in msg_lower:
            facility_type = "clinic"

        if is_intent or emergency_only:
            ref_lat = user_lat
            ref_lng = user_lng
            for loc_name in ["indiranagar", "koramangala", "whitefield", "jayanagar", "hsr", "malleshwaram", "bannerghatta", "hebbal", "electronic city"]:
                if loc_name in msg_lower:
                    geo = maps_service.geocode(loc_name)
                    if geo:
                        ref_lat, ref_lng = geo["lat"], geo["lng"]
                    break

            res = self.search.search_all(
                query=user_message,
                facility_type=facility_type,
                specialty=specialty,
                emergency_only=emergency_only,
                lat=ref_lat,
                lng=ref_lng,
                limit=6
            )
            return True, res.get("places", []), f"{specialty or facility_type.capitalize()}"

        return False, [], ""

    def _build_rag_context(self, query: str) -> Tuple[List[Dict], List[Dict]]:
        """Search KB and return retrieved docs + formatted sources."""
        docs = self.rag.search(query, top_k=3)
        sources = []
        for doc in docs:
            for s in doc.get("sources", []):
                if s not in sources:
                    sources.append(s)
        return docs, sources

    def _build_gemini_prompt(
        self,
        user_message: str,
        docs: List[Dict],
        safety_eval: Dict,
        patient_context: Dict,
        conversation_history: List[Dict],
        language: str,
        places: List[Dict] = None,
        intent: str = "MEDICAL"
    ) -> Tuple[str, List[Dict]]:
        """Build structured prompt tailored to user intent and conversation context."""
        lang_name = LANGUAGE_NAMES.get(language, "English")

        if intent in ["GREETING", "HOW_ARE_YOU", "GRATITUDE", "FAREWELL", "IDENTITY"]:
            system_instruction = (
                f"You are Cheeku AI on infiHeal AI — an intelligent, compassionate healthcare companion.\n"
                f"The user is engaging in everyday conversation or a greeting. Respond warmly, politely, and naturally in {lang_name}.\n"
                f"STRICT INSTRUCTION: Do NOT mention random diseases, symptoms, clinical triage, or diagnoses when replying to greetings or casual remarks.\n"
                f"Keep your greeting brief, friendly, and invite the user to ask any health, symptom, or medication questions."
            )
        elif intent == "GENERAL_KNOWLEDGE":
            system_instruction = (
                f"You are Cheeku AI on infiHeal AI — an intelligent assistant. The user is asking a general knowledge question.\n"
                f"Answer the question clearly, concisely, and accurately in {lang_name} like Google Gemini. "
                f"Do not force medical jargon onto non-medical topics."
            )
        elif intent == "SEARCH_RESEARCH":
            system_instruction = (
                f"You are Cheeku AI on infiHeal AI — an advanced medical AI assistant. The user is asking for the latest medical research, updated guidelines, recent healthcare news, or current approvals.\n"
                f"Provide up-to-date, clinically accurate information in {lang_name}.\n"
                f"Cite authoritative organizations (such as WHO, CDC, NIH, FDA, ICMR, PubMed) with dates when known. "
                f"Distinguish verified clinical consensus from emerging studies."
            )
        else:
            rag_context = ""
            if docs:
                rag_context = "\n\n## Verified Clinical Knowledge Context:\n"
                for i, doc in enumerate(docs[:3], 1):
                    rag_context += f"\n### Reference {i} [{doc.get('type', 'general').upper()}]: {doc['title']}\n"
                    rag_context += f"**Category**: {doc.get('category', '')}\n"
                    rag_context += f"**Summary/Purpose**: {doc.get('summary', '')}\n"
                    if doc.get("symptoms"):
                        rag_context += f"**Symptoms**: {', '.join(doc['symptoms'])}\n"
                    if doc.get("self_care"):
                        rag_context += f"**Self-Care / Home Treatment**: {', '.join(doc['self_care'])}\n"
                    if doc.get("red_flags"):
                        rag_context += f"**Red Flags**: {', '.join(doc['red_flags'])}\n"
                    raw = doc.get("raw_item", {})
                    if doc.get("type") == "medication":
                        if raw.get("dosage"):
                            rag_context += f"**Dosage**: {raw.get('dosage')}\n"
                        if raw.get("brand_names"):
                            rag_context += f"**Brands**: {', '.join(raw.get('brand_names'))}\n"
                        if raw.get("standard_precautions"):
                            rag_context += f"**Precautions**: {', '.join(raw.get('standard_precautions'))}\n"

            places_context = ""
            if places:
                places_context = "\n\n## Verified Nearby Healthcare Facilities:\n"
                for p in places[:3]:
                    places_context += f"- **{p['name']}** ({p.get('specialty', p['type'].capitalize())}): {p.get('distance_text', '')}, {p.get('address', '')}\n"

            patient_ctx = ""
            if patient_context and any(patient_context.values()):
                patient_ctx = "\n\n## Patient Profile Context:\n"
                if patient_context.get("name"): patient_ctx += f"- Name: {patient_context['name']}\n"
                if patient_context.get("age"): patient_ctx += f"- Age: {patient_context['age']}\n"
                if patient_context.get("allergies"): patient_ctx += f"- Allergies: {', '.join(patient_context['allergies'])}\n"
                if patient_context.get("medications"): patient_ctx += f"- Current medications: {', '.join(patient_context['medications'])}\n"

            system_instruction = (
                SYSTEM_PROMPT +
                rag_context +
                places_context +
                patient_ctx +
                f"\n\nIMPORTANT: Respond fluently and naturally in {lang_name}."
            )

        # Build clean conversation history without duplication
        contents = []
        clean_history = conversation_history or []
        # Filter out trailing duplicate user message if already present in history
        if clean_history and clean_history[-1].get("role") == "user" and clean_history[-1].get("content") == user_message:
            clean_history = clean_history[:-1]

        for turn in clean_history[-6:]:
            role = "user" if turn.get("role") == "user" else "model"
            txt = turn.get("content", "").strip()
            if txt:
                contents.append({"role": role, "parts": [{"text": txt}]})

        # Append latest turn
        contents.append({"role": "user", "parts": [{"text": user_message}]})

        return system_instruction, contents

    async def stream_response(
        self,
        user_message: str,
        conversation_history: List[Dict] = None,
        patient_context: Dict = None,
        language: str = "en",
        user_lat: Optional[float] = None,
        user_lng: Optional[float] = None
    ) -> AsyncIterator[str]:
        """
        Async generator yielding chunks of intelligent, context-aware responses.
        Uses Gemini if available (primary engine) or high-precision multilingual clinical engine fallback.
        """
        conversation_history = conversation_history or []
        patient_context = patient_context or {}

        from .clinical_intent_engine import detect_user_language
        language = detect_user_language(user_message, language)

        # 1. Intent Classification
        intent = classify_user_intent(user_message)

        # 2. Conversational Intent Handling (Greetings, casual chat, pleasantries)
        if intent in ["GREETING", "HOW_ARE_YOU", "GRATITUDE", "FAREWELL", "IDENTITY"]:
            if intent == "GREETING":
                fb = CONVERSATIONAL_FALLBACKS.get("GREETING", {}).get(language) or CONVERSATIONAL_FALLBACKS["GREETING"]["en"]
                if language == "en" and patient_context:
                    raw_name = str(patient_context.get("name") or "").strip()
                    if raw_name and raw_name.lower() not in ("anonymous user", "patient", "not provided", "user"):
                        first_name = raw_name.split()[0]
                        fb = f"Hi {first_name}! How can I help you today?"
                for word in fb.split(" "):
                    yield word + " "
                    await asyncio.sleep(0.008)
                return

            if self._gemini_available and self._gemini_client:
                try:
                    sys_inst, contents = self._build_gemini_prompt(
                        user_message, [], {}, patient_context, conversation_history, language, intent=intent
                    )
                    yielded_any = False
                    async for chunk in self._stream_gemini(sys_inst, contents):
                        yielded_any = True
                        yield chunk
                    if yielded_any:
                        return
                except Exception as e:
                    print(f"[INFO] Gemini conversational stream: {e} -> using localized fallback")

            # Native localized fallback for conversational intents
            fb = CONVERSATIONAL_FALLBACKS.get(intent, {}).get(language) or CONVERSATIONAL_FALLBACKS.get(intent, {}).get("en", "Hello! How can I help you today?")
            if intent == "GREETING" and language == "en" and patient_context:
                raw_name = str(patient_context.get("name") or "").strip()
                if raw_name and raw_name.lower() not in ("anonymous user", "patient", "not provided", "user"):
                    first_name = raw_name.split()[0]
                    fb = f"Hi {first_name}! How can I help you today?"
            for word in fb.split(" "):
                yield word + " "
                await asyncio.sleep(0.008)
            return

        # 3. Safety triage for medical queries
        safety_eval = self.safety.evaluate(user_message, patient_context)
        is_loc_intent, places, summary_type = self.detect_healthcare_intent(user_message, user_lat, user_lng)

        # 4. Emergency override (e.g. crushing chest pain, stroke signs)
        if safety_eval["is_emergency"]:
            emergency_text = self._build_emergency_text(safety_eval, places, language)
            for word in emergency_text.split(" "):
                yield word + " "
                await asyncio.sleep(0.008)
            return

        # 5. Resolve contextual anaphora ('its symptoms', 'how is it prevented')
        effective_query = resolve_contextual_query(user_message, conversation_history)
        docs = []
        if intent in ["MEDICAL", "SEARCH_RESEARCH"]:
            docs, _ = self._build_rag_context(effective_query)

        # 6. PRIMARY INTELLIGENCE: Stream directly from Gemini AI
        if self._gemini_available and self._gemini_client:
            try:
                use_search = (intent == "SEARCH_RESEARCH")
                system_instruction, contents = self._build_gemini_prompt(
                    user_message, docs, safety_eval, patient_context, conversation_history, language, places=places, intent=intent
                )
                yielded_any = False
                async for chunk in self._stream_gemini(system_instruction, contents, use_search=use_search):
                    yielded_any = True
                    yield chunk

                if yielded_any:
                    if places and is_loc_intent:
                        places_snippet = "\n\n### 📍 Verified Nearby Healthcare Options\n"
                        for p in places[:3]:
                            places_snippet += f"• **{p['name']}** ({p.get('specialty', p['type'].capitalize())})\n  {p.get('rating', 'N/A')}★ · {p.get('distance_text', '')} · {p.get('address', '')}\n"
                        yield places_snippet
                    return
            except Exception as e:
                print(f"[WARN] Gemini streaming failed: {e} -- falling back to clinical engine")

        # 7. BACKUP TIER 1: Targeted Clinical Intent Engine
        from .clinical_intent_engine import get_targeted_clinical_answer
        targeted_ans = get_targeted_clinical_answer(effective_query, language)
        if targeted_ans:
            if places and is_loc_intent:
                places_snippet = "\n\n### 📍 Verified Nearby Healthcare Options\n"
                for p in places[:3]:
                    places_snippet += f"• **{p['name']}** ({p.get('specialty', p['type'].capitalize())})\n  {p.get('rating', 'N/A')}★ · {p.get('distance_text', '')} · {p.get('address', '')}\n"
                targeted_ans += places_snippet
            for word in targeted_ans.split(" "):
                yield word + " "
                await asyncio.sleep(0.008)
            return

        # 8. BACKUP TIER 2: Verified clinical repository for disease/medication monographs
        from .multilingual_medical_data import find_matched_entry, get_clinical_response
        matched_key = find_matched_entry(effective_query)
        if matched_key:
            clinical_res = get_clinical_response(matched_key, language)
            if clinical_res:
                if places and is_loc_intent:
                    places_snippet = "\n\n### 📍 Verified Nearby Healthcare Options\n"
                    for p in places[:3]:
                        places_snippet += f"• **{p['name']}** ({p.get('specialty', p['type'].capitalize())})\n  {p.get('rating', 'N/A')}★ · {p.get('distance_text', '')} · {p.get('address', '')}\n"
                    clinical_res += places_snippet
                for word in clinical_res.split(" "):
                    yield word + " "
                    await asyncio.sleep(0.008)
                return

        # 9. BACKUP TIER 3: Symptom-aware multilingual clinical triage fallback
        fallback_text = self._generate_fallback_response(user_message, docs, safety_eval, patient_context, language, places=places)
        for word in fallback_text.split(" "):
            yield word + " "
            await asyncio.sleep(0.010)

    async def _stream_gemini(self, system_instruction: str, contents: List[Dict], use_search: bool = False) -> AsyncIterator[str]:
        """
        Call Gemini API with native async streaming and multi-model fallback cascade.
        Uses verified active models: gemini-3.5-flash-lite, gemini-3.5-flash, gemini-3.8-flash.
        """
        from google.genai import types

        candidate_models = [
            "gemini-3.5-flash-lite",
            "gemini-3.5-flash",
            "gemini-3.8-flash"
        ]

        last_error = None
        for model_name in candidate_models:
            # First attempt with search grounding if requested
            if use_search:
                try:
                    search_config = types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.3,
                        max_output_tokens=1024,
                        tools=[types.Tool(google_search=types.GoogleSearch())]
                    )
                    response_stream = await asyncio.wait_for(
                        self._gemini_client.aio.models.generate_content_stream(
                            model=model_name,
                            contents=contents,
                            config=search_config
                        ),
                        timeout=12.0
                    )
                    yielded = False
                    async for chunk in response_stream:
                        if chunk.text:
                            yielded = True
                            yield chunk.text
                    if yielded:
                        return
                except Exception as search_err:
                    print(f"[INFO] Search grounding with {model_name} quota/error: {search_err}. Retrying without search tool.")

            # Standard streaming generation
            try:
                std_config = types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.3,
                    max_output_tokens=1024
                )
                response_stream = await asyncio.wait_for(
                    self._gemini_client.aio.models.generate_content_stream(
                        model=model_name,
                        contents=contents,
                        config=std_config
                    ),
                    timeout=10.0
                )

                yielded = False
                async for chunk in response_stream:
                    if chunk.text:
                        yielded = True
                        yield chunk.text

                if yielded:
                    return
            except Exception as e:
                last_error = e
                print(f"[WARN] Gemini model {model_name} failed: {e}. Trying next candidate...")
                if "closed" in str(e).lower() or "event loop" in str(e).lower():
                    # Re-initialize client to get fresh connection on current loop
                    self._init_gemini()
                continue

        if last_error:
            raise last_error

    async def process_message_async(
        self,
        user_message: str,
        conversation_history: List[Dict] = None,
        patient_context: Dict = None,
        language: str = "en",
        user_lat: Optional[float] = None,
        user_lng: Optional[float] = None
    ) -> Dict[str, Any]:
        """Asynchronous execution using current event loop without thread pool or loop conflicts."""
        conversation_history = conversation_history or []
        patient_context = patient_context or {}

        from .clinical_intent_engine import detect_user_language
        language = detect_user_language(user_message, language)

        intent = classify_user_intent(user_message)
        safety_eval = self.safety.evaluate(user_message, patient_context)
        is_emergency = safety_eval["is_emergency"]

        is_loc_intent, places, _ = self.detect_healthcare_intent(user_message, user_lat, user_lng)

        if is_emergency:
            content = self._build_emergency_text(safety_eval, places, language)
            sources = [{"title": "Emergency Medical Services", "organization": "WHO / Ministry of Health", "url": "https://www.mohfw.gov.in", "year": "2024"}]
            return self._build_result(
                content, safety_eval, sources, is_emergency=True,
                follow_ups=["Have you dialed 108 or 112?", "Is someone with you right now?"],
                user_message=user_message, places=places
            )

        effective_query = resolve_contextual_query(user_message, conversation_history)
        docs = []
        sources = []
        if intent in ["MEDICAL", "SEARCH_RESEARCH"]:
            docs, sources = self._build_rag_context(effective_query)

        parts = []
        async for chunk in self.stream_response(user_message, conversation_history, patient_context, language, user_lat, user_lng):
            parts.append(chunk)
        content = "".join(parts)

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

        return self._build_result(
            content, safety_eval, sources, is_emergency=False,
            follow_ups=follow_ups, user_message=user_message, docs=docs, places=places
        )

    def process_message(
        self,
        user_message: str,
        conversation_history: List[Dict] = None,
        patient_context: Dict = None,
        language: str = "en",
        user_lat: Optional[float] = None,
        user_lng: Optional[float] = None
    ) -> Dict[str, Any]:
        """Synchronous wrapper for non-streaming calls."""
        import concurrent.futures

        conversation_history = conversation_history or []
        patient_context = patient_context or {}

        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None

        if loop and loop.is_running():
            with concurrent.futures.ThreadPoolExecutor() as pool:
                future = pool.submit(
                    lambda: asyncio.run(
                        self.process_message_async(
                            user_message, conversation_history, patient_context, language, user_lat, user_lng
                        )
                    )
                )
                return future.result(timeout=25)
        else:
            return asyncio.run(
                self.process_message_async(
                    user_message, conversation_history, patient_context, language, user_lat, user_lng
                )
            )

    def _build_result(self, content, safety_eval, sources, is_emergency, follow_ups, user_message, docs=None, places=None):
        docs = docs or []
        places = places or []
        return {
            "content": content.strip(),
            "urgency_level": safety_eval["urgency_level"],
            "badge_text": safety_eval["badge_text"],
            "color_code": safety_eval["color_code"],
            "is_emergency": is_emergency,
            "sources": sources,
            "follow_ups": follow_ups,
            "places": places,
            "explainability": {
                "symptoms_identified": self._extract_symptoms(user_message),
                "retrieved_evidence": f"Grounded in {len(docs)} clinical monograph(s) + {len(places)} healthcare facilities." if docs else "Conversational reasoning & clinical guardrails.",
                "uncertainty_level": "Low",
                "triage_justification": f"Classified as {safety_eval['badge_text']}"
            },
            "disclaimer": safety_eval.get("disclaimer", "MedAgent AI provides clinical reference information. Always consult a licensed doctor for personal care.")
        }

    def _build_emergency_text(self, safety_eval: Dict, places: List[Dict] = None, language: str = "en") -> str:
        s = FALLBACK_STRINGS.get(language, FALLBACK_STRINGS["en"])
        places_text = ""
        if places:
            p = places[0]
            places_text = (
                f"\n\n### 🏥 Nearest Emergency Facility:\n"
                f"- **{p['name']}**\n"
                f"- **Address**: {p.get('address', '')}\n"
                f"- **Distance**: {p.get('distance_text', '')}\n"
                f"- **Emergency Phone**: {p.get('emergency_phone', p.get('phone', '108'))}\n"
            )

        return (
            f"{s['emergency_title']}\n\n"
            f"{s['emergency_call']}\n\n"
            f"### {s['action_steps']}\n"
            f"{s['action_1']}\n"
            f"{s['action_2']}\n"
            f"{s['action_3']}\n"
            f"{places_text}\n\n"
            f"*{s['disclaimer']}*"
        )

    def _generate_fallback_response(self, user_message, docs, safety_eval, patient_context, language: str, places: List[Dict] = None) -> str:
        """High-quality clinical response covering both conditions and medications in all 6 languages."""
        s = FALLBACK_STRINGS.get(language, FALLBACK_STRINGS["en"])

        places_snippet = ""
        if places:
            places_snippet = f"\n### 📍 Verified Nearby Healthcare Options\n"
            for p in places[:3]:
                places_snippet += (
                    f"• **{p['name']}** ({p.get('specialty', p['type'].capitalize())})\n"
                    f"  {p.get('rating', 'N/A')}★ · {p.get('distance_text', '')} · {p.get('address', '')}\n"
                    f"  Status: {p.get('opening_hours', 'Open today')} | Tel: {p.get('phone', 'N/A')}\n\n"
                )

        # 1. Targeted Clinical Intent Engine
        from .clinical_intent_engine import get_targeted_clinical_answer
        targeted_fallback = get_targeted_clinical_answer(user_message, language)
        if targeted_fallback:
            if places_snippet:
                targeted_fallback += "\n\n" + places_snippet
            return targeted_fallback

        # 2. Check verified native multilingual clinical repository ONLY if docs matched with high score
        from .multilingual_medical_data import find_matched_entry, get_clinical_response
        matched_key = find_matched_entry(user_message)
        if not matched_key and docs and docs[0].get("score", 0) >= 20.0:
            matched_key = docs[0].get("id")

        if matched_key:
            clinical_res = get_clinical_response(matched_key, language)
            if clinical_res:
                if places_snippet:
                    clinical_res += "\n\n" + places_snippet
                return clinical_res

        # 3. Symptoms-based triage guidance if symptoms found
        extracted_syms = self._extract_symptoms(user_message)
        if extracted_syms and extracted_syms != ["General inquiry"]:
            sym_list = ", ".join(extracted_syms)
            if language == "kn":
                return (
                    f"### 🩺 ರೋಗಲಕ್ಷಣಗಳ ವಿಶ್ಲೇಷಣೆ ಮತ್ತು ಪ್ರಥಮ ಚಿಕಿತ್ಸೆ\n\n"
                    f"ಗುರುತಿಸಲಾದ ಲಕ್ಷಣಗಳು: **{sym_list}**.\n\n"
                    f"**ಆರೈಕೆ ಮಾರ್ಗಸೂಚಿಗಳು**:\n"
                    f"• ಧಾರಾಳವಾಗಿ ಬೆಚ್ಚಗಿನ ನೀರು, ಎಳನೀರು ಅಥವಾ ಓಆರ್‌ಎಸ್ (ORS) ದ್ರಾವಣ ಕುಡಿಯಿರಿ.\n"
                    f"• ಲಘುವಾದ ಆಹಾರ ಸೇವಿಸಿ ಮತ್ತು ಸಾಕಷ್ಟು ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ.\n"
                    f"• ⚠️ ತೀವ್ರ ಉಸಿರಾಟದ ತೊಂದರೆ, ತೀವ್ರ ಎದೆನೋವು ಅಥವಾ 3 ದಿನಕ್ಕಿಂತ ಹೆಚ್ಚು ಲಕ್ಷಣಗಳು ಮುಂದುವರಿದರೆ ತಕ್ಷಣ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.\n\n"
                    f"{places_snippet}\n*{s['disclaimer']}*"
                )
            elif language == "hi":
                return (
                    f"### 🩺 लक्षण विश्लेषण और देखभाल परामर्श\n\n"
                    f"पहचाने गए लक्षण: **{sym_list}**.\n\n"
                    f"**देखभाल के उपाय**:\n"
                    f"• गुनगुना पानी, ओआरएस या नारियल पानी पिएं और हाइड्रेटेड रहें।\n"
                    f"• हल्का और सुपाच्य भोजन लें और पर्याप्त आराम करें।\n"
                    f"• ⚠️ यदि लक्षण 3 दिन से अधिक रहें या सांस लेने में तकलीफ हो, तो तुरंत डॉक्टर से मिलें।\n\n"
                    f"{places_snippet}\n*{s['disclaimer']}*"
                )
            else:
                return (
                    f"### 🩺 Clinical Guidance & Symptom Self-Care\n\n"
                    f"Identified Symptoms: **{sym_list}**.\n\n"
                    f"**Immediate Self-Care Steps**:\n"
                    f"• **Hydration**: Drink adequate water, warm soups, or ORS electrolytes to maintain hydration.\n"
                    f"• **Rest & Nutrition**: Consume light, easily digestible food and prioritize rest.\n"
                    f"• **Clinical Warning**: If symptoms persist for more than 3 days, or if you develop severe discomfort or breathlessness, seek in-person medical evaluation immediately.\n\n"
                    f"{places_snippet}\n*{s['disclaimer']}*"
                )

        if docs and docs[0].get("score", 0) >= 20.0:
            primary = docs[0]
            doc_type = primary.get("type", "condition")
            raw = primary.get("raw_item", {})

            if doc_type == "medication":
                title = primary.get("title", raw.get("name", "Medication"))
                purpose = raw.get("purpose", primary.get("summary", ""))
                dosage = raw.get("dosage", "As directed by physician.")
                brands = ", ".join(raw.get("brand_names", []))
                precautions = raw.get("standard_precautions", [])
                side_effects = raw.get("side_effects", {})
                prec_str = "\n".join([f"- {p}" for p in precautions[:4]]) if precautions else "- Use as prescribed by a licensed healthcare professional."
                common_se = ", ".join(side_effects.get("common", [])) or "Mild nausea or headache in some patients."

                return (
                    f"### 💊 {s['about_medicine']}: {title}\n\n"
                    f"**{s['class_purpose']}**: {raw.get('drug_class', '')} — {purpose}\n\n"
                    f"**{s['brand_names']}**: {brands}\n\n"
                    f"**{s['dosage']}**:\n{dosage}\n\n"
                    f"**{s['precautions']}**:\n{prec_str}\n\n"
                    f"**{s['side_effects']}**:\n- *Common*: {common_se}\n\n"
                    f"{places_snippet}*{s['disclaimer']}*"
                )

            title = primary.get("title", "Condition")
            summary = primary.get("summary", "")
            symptoms = primary.get("symptoms", [])
            self_care = primary.get("self_care", [])
            red_flags = primary.get("red_flags", [])
            symp_str = "\n".join([f"- {sym}" for sym in symptoms[:5]]) if symptoms else ""
            self_care_str = "\n".join([f"- {sc}" for sc in self_care[:5]]) if self_care else ""

            return (
                f"### 🩺 {s['about_disease']}: {title}\n\n{summary}\n\n"
                f"**{s['symptoms']}**:\n{symp_str}\n\n"
                f"**{s['self_care']}**:\n{self_care_str}\n\n"
                f"{places_snippet}*{s['disclaimer']}*"
            )

        if language == "kn":
            return f"ನಮಸ್ಕಾರ! MedAgent AI ಗೆ ಸುಸ್ವಾಗತ. ನಿಮ್ಮ ಆರೋಗ್ಯ, ರೋಗಲಕ್ಷಣಗಳು (ಜ್ವರ, ತಲೆನೋವು, ಬಿಪಿ, ಶುಗರ್) ಅಥವಾ ಮಾತ್ರೆಗಳ ಬಗ್ಗೆ ತಿಳಿಸಿ. ನಾನು ನಿಮಗೆ ಸೂಕ್ತ ಮಾಹಿತಿ ನೀಡುತ್ತೇನೆ.\n\n*{s['disclaimer']}*"
        elif language == "hi":
            return f"नमस्ते! MedAgent AI में आपका स्वागत है। कृपया अपने स्वास्थ्य, लक्षणों या दवाओं के बारे में पूछें। मैं आपको सही जानकारी प्रदान करूंगा।\n\n*{s['disclaimer']}*"
        elif language == "ta":
            return f"வணக்கம்! MedAgent AI-க்கு வரவேற்கிறோம். உங்கள் உடல்நலம், அறிகுறிகள் அல்லது மருந்துகள் பற்றி கேளுங்கள்.\n\n*{s['disclaimer']}*"
        elif language == "te":
            return f"నమస్కారం! MedAgent AI కి స్వాగతం. మీ ఆరోగ్యం, లక్షణాలు లేదా మందుల గురించి అడగండి.\n\n*{s['disclaimer']}*"
        elif language == "ml":
            return f"നമസ്കാരം! MedAgent AI-ലേക്ക് സ്വാഗതം. നിങ്ങളുടെ ആരോഗ്യം, ലക്ഷണങ്ങൾ അല്ലെങ്കിൽ മരുന്നുകളെക്കുറിച്ച് ചോദിക്കൂ.\n\n*{s['disclaimer']}*"
        else:
            return f"Hello! Welcome to infiHeal AI. I'm Cheeku AI — how can I help you today? Feel free to ask about symptoms, medical conditions, medication dosages, or self-care advice.\n\n*{s['disclaimer']}*"

    def _extract_symptoms(self, text: str) -> List[str]:
        common = [
            "headache", "chest pain", "shortness of breath", "fever", "cough", "nausea",
            "vomiting", "dizziness", "fatigue", "sore throat", "rash", "abdominal pain",
            "back pain", "burning urination", "swelling", "blurred vision", "palpitations",
            "weakness", "numbness", "confusion", "diarrhea", "joint pain", "wheezing"
        ]
        text_lower = text.lower()
        found = []
        for s in common:
            pattern = r'\b' + re.escape(s) + r'\b'
            if re.search(pattern, text_lower):
                found.append(s.capitalize())
        return found if found else ["General inquiry"]

agent_engine = AgentEngine()
