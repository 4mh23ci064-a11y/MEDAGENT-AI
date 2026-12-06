"""
Clinical Intent & Dynamic Medical Reasoning Engine for MedAgent AI.
Delivers direct, clinically accurate, question-tailored answers across 6 languages:
English (en), Kannada (kn), Hindi (hi), Tamil (ta), Telugu (te), and Malayalam (ml).
Covers specific nuances: food & timing with tablets, disease diets, dosages, interactions, and red flags.
"""

from typing import Dict, Any, Optional, List
import re

def detect_user_language(text: str, fallback_lang: str = "en") -> str:
    """Auto-detect language from Unicode script or common transliterations."""
    for ch in text:
        cp = ord(ch)
        if 0x0C80 <= cp <= 0x0CFF:
            return "kn"
        elif 0x0900 <= cp <= 0x097F:
            return "hi"
        elif 0x0B80 <= cp <= 0x0BFF:
            return "ta"
        elif 0x0C00 <= cp <= 0x0C7F:
            return "te"
        elif 0x0D00 <= cp <= 0x0D7F:
            return "ml"

    # Transliteration heuristics
    text_lower = text.lower()
    kn_words = ["jwara", "jvara", "thogo", "thogobahuda", "madbeku", "madodu", "oota", "tinnodu", "yenu", "enu", "hege", "tale", "novvu"]
    if any(re.search(r'\b' + re.escape(w) + r'\b', text_lower) for w in kn_words):
        return "kn"

    hi_words = ["bukhar", "kya", "khaye", "khana", "khayein", "sardard", "dawa", "goli", "le", "sakte"]
    if any(re.search(r'\b' + re.escape(w) + r'\b', text_lower) for w in hi_words):
        return "hi"

    return fallback_lang or "en"


def detect_intent_and_topic(query: str) -> Dict[str, Any]:
    """Analyzes user query to extract specific clinical topic and intent."""
    q_lower = query.lower().strip()

    # Topic Identification
    topic = "general"
    if any(k in q_lower for k in ["dolo", "paracetamol", "calpol", "crocin", "metacin", "ಪ್ಯಾರಾಸಿಟಮಾಲ್", "ಡೋಲೋ", "पैरासिटामोल", "डोलो", "பாராசிட்டமால்", "டோலோ", "పారాసిటమాల్", "డోలో", "പാരസെറ്റമോൾ", "ഡോളോ"]):
        topic = "dolo"
    elif any(k in q_lower for k in ["pan 40", "pantoprazole", "pantocid", "pan-d", "pantop", "ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್", "ಪ್ಯಾನ್ 40", "पैन 40", "पैंटोप्राजोल", "பான் 40", "పాన్ 40", "പാൻ 40"]):
        topic = "pan40"
    elif any(k in q_lower for k in ["metformin", "glycomet", "glucophage", "ಮೆಟ್‌ಫಾರ್ಮಿನ್", "ಶುಗರ್ ಮಾತ್ರೆ", "मेटफॉर्मिन", "மெட்ஃபோர்மின்", "మెట్‌ఫార్మిన్", "മെറ്റ്ഫോർമിൻ"]):
        topic = "metformin"
    elif any(k in q_lower for k in ["cetirizine", "cetzine", "okacet", "ಅಲರ್ಜಿ ಮಾತ್ರೆ", "ಸೆಟ್ರಿಜಿನ್", "ಸಾಲರ್ಜಿ", "सिट्रिजिन", "செட்ரிசின்", "సెట్రిజిన్", "സെറ്റിരിസിൻ"]):
        topic = "cetirizine"
    elif any(k in q_lower for k in ["azithromycin", "azee", "azee 500", "azicip", "zithromax", "ಅಜಿತ್ರೊಮೈಸಿನ್", "ಎಜಿ 500", "एजिथ्रोमाइसिन", "அசித்ரோமைசின்", "అజిత్రోమైసిన్", "അസിത്രോമൈസിൻ"]):
        topic = "azithromycin"
    elif any(k in q_lower for k in ["amoxicillin", "mox 500", "novamox", "ಅಮೋಕ್ಸಿಸಿಲಿನ್", "अमोक्सिसिलिन", "அமோக்சிசிலின்", "అమోక్సిసిలిన్", "അമോക്സിസിലിൻ"]):
        topic = "amoxicillin"
    elif any(k in q_lower for k in ["ors", "oral rehydration", "electral", "ಓಆರ್‌ಎಸ್", "ಇಲೆಕ್ಟ್ರಾಲ್", "ओआरएस", "ஓஆர்எஸ்", "ఓఆర్ఎస్", "ഒആർഎസ്"]):
        topic = "ors"
    elif any(k in q_lower for k in ["ibuprofen", "combiflam", "brufen", "ಕಾಂಬಿಫ್ಲಾಮ್", "ಕಾಂಬಿಪ್ಲಾಮ್", "आइबुप्रोफेन", "கம்பிஃபிளாம்", "కాంబిఫ్లామ్", "കോംബിഫ്ലാം"]):
        topic = "ibuprofen"
    elif any(k in q_lower for k in ["dengue", "breakbone", "platelet", "platelets", "ಡೆಂಗ್ಯೂ", "ಡೆಂಗಿ", "ಪ್ಲೇಟ್ಲೆಟ್", "डेंगू", "प्लेटलेट्स", "டெங்கு", "డెంగ్యూ", "ഡെങ്കി"]):
        topic = "dengue"
    elif any(k in q_lower for k in ["diabetes", "sugar", "blood sugar", "glucose", "ಮಧುಮೇಹ", "ಸಕ್ಕರೆ ಕಾಯಿಲೆ", "ಶುಗರ್", "मधुमेह", "शुगर", "डायबिटीज", "சர்க்கரை", "షుగర్", "പ്രമേഹം"]):
        topic = "diabetes"
    elif any(k in q_lower for k in ["blood pressure", "hypertension", "high bp", "bp", "ರಕ್ತದೊತ್ತಡ", "ಬಿಪಿ", "ಹೈ ಬಿಪಿ", "रक्तचाप", "बीपी", "ரத்த அழுத்தம்", "రక్తపోటు", "രക്തസമ്മർദ്ദം"]):
        topic = "hypertension"
    elif any(k in q_lower for k in ["acidity", "acid reflux", "heartburn", "gerd", "gas", "burning", "chest burn", "ಎದೆಯುರಿ", "ಅಸಿಡಿಟಿ", "ಗ್ಯಾಸ್ಟ್ರಿಕ್", "ಹೊಟ್ಟೆ ಉರಿ", "एसिडिटी", "सीने में जलन", "நெஞ்செரிச்சல்", "కడుపులో మంట", "നെഞ്ചെരിച്ചിൽ"]):
        topic = "gerd"
    elif any(k in q_lower for k in ["headache", "migraine", "head pain", "throbbing head", "ತಲೆನೋವು", "ಮೈಗ್ರೇನ್", "सिरदर्द", "माइग्रेन", "தலைவலி", "తలనొప్పి", "തലവേദന"]):
        topic = "headache"
    elif any(k in q_lower for k in ["fever", "pyrexia", "high temp", "temperature", "chills", "ಜ್ವರ", "ಮೈಬಿಸಿ", "ಬುಖಾರ್", "बुखार", "காய்ச்சல்", "జ్వరం", "പനി"]):
        topic = "fever"
    elif any(k in q_lower for k in ["cough", "cold", "flu", "sore throat", "sneezing", "runny nose", "ನೆಗಡಿ", "ಕೆಮ್ಮು", "ಗಂಟಲು ನೋವು", "खांसी", "जुकाम", "இருமல்", "சளி", "దగ్గు", "జలుబు", "ചുമ", "ജലദോഷം"]):
        topic = "cough_cold"
    elif any(k in q_lower for k in ["diarrhea", "loose motion", "vomiting", "loose motions", "stomach upset", "ಭೇದಿ", "ವಾಂತಿ", "ಹೊಟ್ಟೆ ಕೆಟ್ಟಿದೆ", "दस्त", "उल्टी", "வயிற்றுப்போக்கு", "విరేచనాలు", "വയറിളക്കം"]):
        topic = "diarrhea"

    # Intent Identification
    intent = "general"
    if any(k in q_lower for k in [
        "coffee", "tea", "milk", "drink", "empty stomach", "before food", "after food", "with food", "alcohol", "beer", "wine",
        "ಕಾಫಿ", "ಟೀ", "ಹಾಲು", "ಖಾಲಿ ಹೊಟ್ಟೆ", "ಊಟದ ಮೊದಲು", "ಊಟದ ನಂತರ", "ಮದ್ಯ",
        "कॉफी", "चाय", "दूध", "खाली पेट", "खाने से पहले", "खाने के बाद", "शराब",
        "காபி", "பால்", "வெறும் வயிறு", "சாப்பிடும் முன்", "சாப்பிட்ட பின்",
        "టీ", "పాలు", "ఖాళీ కడుపు", "భోజనానికి ముందు", "భోజనం తర్వాత",
        "കാപ്പി", "പാൽ", "വെറും വയറ്റിൽ", "ഭക്ഷണത്തിന് ശേഷം"
    ]):
        intent = "timing_food"
    elif any(k in q_lower for k in [
        "eat", "diet", "food to avoid", "fruits", "nutrition", "what should i eat", "menu", "meal",
        "ತಿನ್ನಬೇಕು", "ಆಹಾರ", "ತಿಂಡಿ", "ಯಾವ ಹಣ್ಣು", "ತಿನ್ನಬಾರದು",
        "क्या खाएं", "आहार", "भोजन", "क्या न खाएं",
        "என்ன சாப்பிட", "உணவு முறை",
        "ఏమి తినాలి", "ఆహారం",
        "എന്ത് കഴിക്കണം", "ഭക്ഷണക്രമം"
    ]):
        intent = "diet_nutrition"
    elif any(k in q_lower for k in [
        "dosage", "dose", "how many", "how much", "how often", "times a day", "mg", "tablets", "frequency",
        "ಎಷ್ಟು ಮಾತ್ರೆ", "ಪ್ರಮಾಣ", "ದಿನಕ್ಕೆ ಎಷ್ಟು",
        "कितनी गोली", "खुराक", "कितनी बार",
        "எத்தனை மாத்திரை", "அளவு",
        "ఎన్ని మాత్రలు", "మోతాదు",
        "എത്ര ഗുളിക", "അളവ്"
    ]):
        intent = "dosage_usage"
    elif any(k in q_lower for k in [
        "side effect", "side effects", "safe", "danger", "pregnancy", "driving", "sleepy", "drowsy", "harm", "harmful",
        "ಅಡ್ಡಪರಿಣಾಮ", "ಸುರಕ್ಷಿತವೇ", "ಗರ್ಭಿಣಿ", "ನಿದ್ದೆ",
        "दुष्प्रभाव", "सुरक्षित", "गर्भावस्था", "नींद",
        "பக்க விளைவு", "பாதுகாப்பானதா", "தூக்கம்",
        "దుష్ప్రభావాలు", "సురక్షితమా", "నిద్ర",
        "പാർശ്വഫലങ്ങൾ", "സുരക്ഷിതമാണോ", "ഉറക്കം"
    ]):
        intent = "safety_side_effects"
    elif any(k in q_lower for k in [
        "together", "combine", "combination", "with ibuprofen", "along with", "interaction", "mix",
        "ಜೊತೆಗೆ", "ಒಟ್ಟಿಗೆ ತೆಗೆದುಕೊಳ್ಳಬಹುದೇ", "ಸಂಯೋಜನೆ",
        "एक साथ", "के साथ ले सकते हैं",
        "சேர்த்து", "ஒன்றாக",
        "కలిపి", "ఒకేసారి",
        "ഒരുമിച്ച്", "കൂടെ"
    ]):
        intent = "interaction_combo"
    elif any(k in q_lower for k in [
        "home remedy", "natural", "at home", "cure", "remedies", "remedy",
        "ಮನೆಮದ್ದು", "ಮನೆಯಲ್ಲೇ", "ಗುಣಪಡಿಸುವುದು",
        "घरेलू नुस्खे", "उपचार", "घरेलू उपाय",
        "நாட்டு மருந்து", "வீட்டு வைத்தியம்",
        "చిట్కాలు", "ఇంటి చిట్కాలు",
        "ഒറ്റമൂലി", "വീട്ടുചികിത്സ"
    ]):
        intent = "home_remedy"
    elif any(k in q_lower for k in [
        "why", "cause", "reason", "symptoms", "feel like", "why does",
        "ಏಕೆ", "ಕಾರಣ", "ಲಕ್ಷಣಗಳು",
        "क्यों", "कारण", "लक्षण",
        "ஏன்", "காரணம்", "அறிகுறிகள்",
        "ఎందుకు", "కారణం", "లక్షణాలు",
        "എന്തുകൊണ്ട്", "കാരണം", "ലക്ഷണങ്ങൾ"
    ]):
        intent = "symptoms_cause"
    elif any(k in q_lower for k in [
        "doctor", "hospital", "emergency", "when to visit", "admit",
        "ವೈದ್ಯರನ್ನು ಯಾವಾಗ", "ಆಸ್ಪತ್ರೆ",
        "डॉक्टर को कब दिखाएं", "अस्पताल",
        "மருத்துவமனை", "மருத்துவரை எப்போது",
        "డాక్టర్", "ఆసుపత్రి",
        "ഡോക്ടർ", "ആശുപത്രി"
    ]):
        intent = "when_doctor"

    return {"topic": topic, "intent": intent}


def get_targeted_clinical_answer(query: str, lang: str = "en") -> Optional[str]:
    """Generates targeted, direct clinical response grounded in patient question."""
    actual_lang = detect_user_language(query, lang)
    info = detect_intent_and_topic(query)
    topic = info["topic"]
    intent = info["intent"]

    # ──────────────────────────────────────────────────────────────────────────
    # 1. PARACETAMOL / DOLO 650
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "dolo":
        if intent == "timing_food":
            answers = {
                "en": (
                    "**Yes, you can take Dolo 650 (Paracetamol) with water, milk, or coffee.**\n\n"
                    "• **With Coffee / Tea**: It is generally safe. Caffeine can slightly enhance paracetamol's pain relief. However, drink a glass of water to avoid mild acidity.\n"
                    "• **With Food vs Empty Stomach**: Paracetamol can be taken with or without food. Taking it with light food or milk helps prevent any stomach irritation.\n"
                    "• **⚠️ Strictly Avoid Alcohol**: Do NOT take Dolo with alcohol, as combining paracetamol and alcohol significantly increases liver damage risks.\n"
                    "• **Dosage Rule**: Maximum 4 tablets (2600mg) in 24 hours. Keep at least 4 to 6 hours between doses."
                ),
                "kn": (
                    "**ಹೌದು, ಡೋಲೋ 650 (ಪ್ಯಾರಾಸಿಟಮಾಲ್) ಅನ್ನು ನೀರು, ಹಾಲು ಅಥವಾ ಕಾಫಿಯೊಂದಿಗೆ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.**\n\n"
                    "• **ಕಾಫಿ/ಟೀ ಜೊತೆ**: ತೆಗೆದುಕೊಳ್ಳುವುದು ಸುರಕ್ಷಿತ. ಕಾಫಿಯಲ್ಲಿರುವ ಕೆಫೀನ್ ನೋವು ನಿವಾರಣೆಯನ್ನು ಸ್ವಲ್ಪ ವೇಗಗೊಳಿಸುತ್ತದೆ. ಆದರೆ ಅಸಿಡಿಟಿ ತಪ್ಪಿಸಲು ಒಂದು ಲೋಟ ನೀರು ಕುಡಿಯಿರಿ.\n"
                    "• **ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ ಅಥವಾ ಊಟದ ನಂತರ**: ಡೋಲೋ ಅನ್ನು ಊಟಕ್ಕೆ ಮುಂಚೆ ಅಥವಾ ಊಟದ ನಂತರವೂ ತೆಗೆದುಕೊಳ್ಳಬಹುದು. ಲಘು ಆಹಾರದ ನಂತರ ತೆಗೆದುಕೊಂಡರೆ ಹೊಟ್ಟೆ ಉರಿ ಉಂಟಾಗುವುದಿಲ್ಲ.\n"
                    "• **⚠️ ಮದ್ಯಪಾನ (ಆಲ್ಕೋಹಾಲ್) ಜೊತೆ ಬೇಡ**: ಡೋಲೋ ಜೊತೆ ಮದ್ಯ ಸೇವಿಸಬಾರದು, ಇದು ಲಿವರ್‌ಗೆ (ಯಕೃತ್ತು) ಹಾನಿ ಉಂಟುಮಾಡುತ್ತದೆ.\n"
                    "• **ಮಾತ್ರೆ ಪ್ರಮಾಣ**: 24 ಗಂಟೆಗಳಲ್ಲಿ ಗರಿಷ್ಠ 4 ಮಾತ್ರೆಗಳು (2600mg). ಎರಡು ಮಾತ್ರೆಗಳ ನಡುವೆ ಕನಿಷ್ಠ 4 ರಿಂದ 6 ಗಂಟೆಗಳ ಅಂತರವಿರಲಿ."
                ),
                "hi": (
                    "**हाँ, आप डोलो 650 (पैरासिटामोल) को पानी, दूध या कॉफी के साथ ले सकते हैं।**\n\n"
                    "• **कॉफी/चाय के साथ**: यह सुरक्षित है। कॉफी का कैफीन दर्द निवारक प्रभाव को थोड़ा तेज कर सकता है। हालांकि, एसिडिटी से बचने के लिए पानी जरूर पिएं।\n"
                    "• **खाने के साथ या खाली पेट**: इसे खाली पेट या खाने के बाद भी लिया जा सकता है। हल्के भोजन या दूध के बाद लेना पेट के लिए सबसे सुरक्षित है।\n"
                    "• **⚠️ शराब से बचें**: डोलो के साथ शराब का सेवन बिल्कुल न करें, इससे लिवर को गंभीर नुकसान हो सकता है।\n"
                    "• **खुराक नियम**: 24 घंटे में अधिकतम 4 गोलियां (2600mg) ही लें। दो खुराकों के बीच 4 से 6 घंटे का अंतर रखें।"
                ),
                "ta": (
                    "**ஆம், டோலோ 650 மாத்திரையை தண்ணீர், பால் அல்லது காபியுடன் எடுத்துக்கொள்ளலாம்.**\n\n"
                    "• **காபி/டீயுடன்**: எடுத்துக்கொள்வது பாதுகாப்பானது. காபியிலுள்ள காஃபின் வலியை விரைவில் குறைக்க உதவும்.\n"
                    "• **சாப்பிடும் முன் அல்லது பின்**: இதை வெறும் வயிற்றிலோ அல்லது உணவுக்குப் பிறகோ உட்கொள்ளலாம்.\n"
                    "• **⚠️ மது அருந்த வேண்டாம்**: டோலோவுடன் மது அருந்தினால் கல்லீரல் பாதிப்பு ஏற்படும் அபாயம் அதிகம்.\n"
                    "• **அளவு**: 24 மணி நேரத்தில் அதிகபட்சம் 4 மாத்திரைகளுக்கு மேல் எடுக்கக் கூடாது."
                ),
                "te": (
                    "**అవును, డోలో 650 (పారాసిటమాల్) ను నీరు, పాలు లేదా కాఫీతో తీసుకోవచ్చు.**\n\n"
                    "• **కాఫీ/టీ తో**: తీసుకోవడం సురక్షితం. అయితే ఎసిడిటీ రాకుండా మంచి నీళ్లు ఎక్కువగా తాగాలి.\n"
                    "• **భోజనం తర్వాత**: తేలికపాటి ఆహారం లేదా పాలు తాగిన తర్వాత తీసుకుంటే కడుపులో మంట రాదు.\n"
                    "• **⚠️ ఆల్కహాల్ వద్దు**: డోలోతో మద్యం తాగితే కాలేయం (లివర్) దెబ్బతినే ప్రమాదం ఉంది.\n"
                    "• **మోతాదు**: 24 గంటల్లో గరిష్టంగా 4 మాత్రలు మాత్రమే తీసుకోవాలి."
                ),
                "ml": (
                    "**അതെ, ഡോളോ 650 (പാരസെറ്റമോൾ) വെള്ളം, പാൽ അല്ലെങ്കിൽ കാപ്പിയോടൊപ്പം കഴിക്കാം.**\n\n"
                    "• **കാപ്പി/ചായയോടൊപ്പം**: സുരക്ഷിതമാണ്. എങ്കിലും അസിഡിറ്റി ഒഴിവാക്കാൻ വെള്ളം കുടിക്കുക.\n"
                    "• **ഭക്ഷണത്തോടൊപ്പം**: ലഘുഭക്ഷണത്തിന് ശേഷമോ പാലോടൊപ്പമോ കഴിക്കുന്നത് വയറിന് നല്ലതാണ്.\n"
                    "• **⚠️ മദ്യം ഒഴിവാക്കുക**: ഡോളോയോടൊപ്പം മദ്യം കഴിക്കുന്നത് കരളിന് ഗുരുതരമായ തകരാറുണ്ടാക്കും.\n"
                    "• **അളവ്**: 24 മണിക്കൂറിൽ പരമാവധി 4 ഗുളികകൾ മാത്രം കഴിക്കുക."
                )
            }
            return answers.get(actual_lang, answers["en"])

        if intent in ["dosage_usage", "general"]:
            answers = {
                "en": (
                    "**Dolo 650 (Paracetamol 650mg) Dosage & Usage Guide:**\n\n"
                    "• **Adult Dosage**: 1 tablet (650mg) every 4 to 6 hours as needed for fever or body pain.\n"
                    "• **Maximum Daily Limit**: Strictly do NOT exceed 4 tablets (2600mg) in 24 hours to prevent liver toxicity.\n"
                    "• **Duration**: Do not self-medicate for more than 3 consecutive days for fever or 5 days for pain without doctor review.\n"
                    "• **Pediatric Notice**: Dolo 650 is meant for adults and adolescents weighing over 45 kg. For children under 12, use pediatric syrups calculated by body weight (10-15 mg/kg)."
                ),
                "kn": (
                    "**ಡೋಲೋ 650 (ಪ್ಯಾರಾಸಿಟಮಾಲ್) ಮಾತ್ರೆ ಬಳಕೆ ಮತ್ತು ಪ್ರಮಾಣ:**\n\n"
                    "• **ವಯಸ್ಕರ ಪ್ರಮಾಣ**: ಜ್ವರ ಅಥವಾ ಮೈಕೈ ನೋವಿದ್ದಾಗ 1 ಮಾತ್ರೆ (650mg). ಅಗತ್ಯವಿದ್ದರೆ 4 ರಿಂದ 6 ಗಂಟೆಗಳ ನಂತರ ಮತ್ತೊಂದು ಮಾತ್ರೆ.\n"
                    "• **ಗರಿಷ್ಠ ಮಿತಿ**: ದಿನಕ್ಕೆ ಗರಿಷ್ಠ 4 ಮಾತ್ರೆಗಳಿಗಿಂತ ಹೆಚ್ಚು ತೆಗೆದುಕೊಳ್ಳಬಾರದು (ಲಿವರ್ ರಕ್ಷಣೆಗಾಗಿ).\n"
                    "• **ಅವಧಿ**: ವೈದ್ಯರ ಸಲಹೆಯಿಲ್ಲದೆ ಸತತ 3 ದಿನಗಳಿಗಿಂತ ಹೆಚ್ಚು ಕಾಲ ಜ್ವರಕ್ಕೆ ಇದನ್ನು ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.\n"
                    "• **ಮಕ್ಕಳಿಗೆ**: 45 ಕೆಜಿಗಿಂತ ಕಡಿಮೆ ತೂಕವಿರುವ ಮಕ್ಕಳಿಗೆ ಡೋಲೋ 650 ಕೊಡಬೇಡಿ. ಮಕ್ಕಳಿಗೆ ಸಿರಪ್ ರೂಪದಲ್ಲಿ ತೂಕಕ್ಕೆ ತಕ್ಕಂತೆ ನೀಡಬೇಕು."
                ),
                "hi": (
                    "**डोलो 650 (पैरासिटामोल) खुराक और उपयोग निर्देश:**\n\n"
                    "• **वयस्क खुराक**: बुखार या दर्द होने पर 1 गोली (650mg) हर 4 से 6 घंटे में ली जा सकती है।\n"
                    "• **दैनिक अधिकतम सीमा**: 24 घंटे में 4 गोलियों से अधिक बिल्कुल न लें (लिवर की सुरक्षा के लिए)।\n"
                    "• **अवधि**: डॉक्टर की सलाह के बिना लगातार 3 दिन से अधिक बुखार के लिए न लें।\n"
                    "• **बच्चों के लिए**: 12 वर्ष से कम उम्र के बच्चों को 650mg की गोली न दें, उनके लिए ड्रॉप्स या सिरप का उपयोग करें।"
                )
            }
            return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 2. PANTOPRAZOLE / PAN 40
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "pan40":
        answers = {
            "en": (
                "**PAN 40 (Pantoprazole 40mg) Timing & Instructions:**\n\n"
                "• **Best Time to Take**: MUST be taken **30 to 60 minutes BEFORE breakfast** on an empty stomach in the morning.\n"
                "• **Why on Empty Stomach?**: Pantoprazole works by switching off stomach acid pumps. Taking it before meals ensures maximum suppression of acid before food triggers acid release.\n"
                "• **How to Swallow**: Swallow the whole tablet with a glass of water. Do NOT crush, chew, or break it.\n"
                "• **Used For**: Acidity, GERD (gastroesophageal reflux), heartburn, and stomach ulcers."
            ),
            "kn": (
                "**ಪ್ಯಾನ್ 40 (ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್) ಸೇವಿಸುವ ಸರಿಯಾದ ವಿಧಾನ:**\n\n"
                "• **ಸರಿಯಾದ ಸಮಯ**: ಬೆಳಿಗ್ಗೆ ತಿಂಡಿ ತಿನ್ನುವುದಕ್ಕಿಂತ **30 ರಿಂದ 60 ನಿಮಿಷ ಮುಂಚಿತವಾಗಿ ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ** ತೆಗೆದುಕೊಳ್ಳಬೇಕು.\n"
                "• **ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲೇ ಏಕೆ?**: ಇದು ಹೊಟ್ಟೆಯಲ್ಲಿ ಆಮ್ಲ (ಆಸಿಡ್) ಉತ್ಪತ್ತಿಯಾಗುವ ಪಂಪ್‌ಗಳನ್ನು ಮುಂಚಿತವಾಗಿಯೇ ನಿಯಂತ್ರಿಸುತ್ತದೆ. ಊಟದ ನಂತರ ತೆಗೆದುಕೊಂಡರೆ ಇದರ ಪ್ರಭಾವ ಕಡಿಮೆಯಾಗುತ್ತದೆ.\n"
                "• **ಸೇವಿಸುವ ವಿಧಾನ**: ಪೂರ್ತಿ ಮಾತ್ರೆಯನ್ನು ನೀರಿನೊಂದಿಗೆ ನುಂಗಿ, ಜಗಿಯಬೇಡಿ ಅಥವಾ ಪುಡಿ ಮಾಡಬೇಡಿ.\n"
                "• **ಉಪಯೋಗ**: ಅಸಿಡಿಟಿ, ಎದೆಯುರಿ, ಗ್ಯಾಸ್ಟ್ರಿಕ್ ಮತ್ತು ಹೊಟ್ಟೆಯ ಹುಣ್ಣು (ಅಲ್ಸರ್) ನಿವಾರಣೆಗೆ."
            ),
            "hi": (
                "**पैन 40 (पैंटोप्राजोल) लेने का सही समय और तरीका:**\n\n"
                "• **लेने का सही समय**: सुबह नाश्ता करने से **30 से 60 मिनट पहले खाली पेट** लेना अनिवार्य है।\n"
                "• **खाली पेट क्यों?**: यह पेट में एसिड बनाने वाले पंपों को पहले ही बंद कर देता है। खाने के बाद लेने से इसका असर कम हो जाता है।\n"
                "• **लेने का तरीका**: पूरी गोली को पानी के साथ निगलें, इसे चबाएं या तोड़ें नहीं।\n"
                "• **उपयोग**: गंभीर एसिडिटी, सीने में जलन, गैस और पेट के अल्सर में उपयोगी।"
            ),
            "ta": (
                "**பான் 40 (Pantoprazole) எப்போது உட்கொள்ள வேண்டும்?**\n\n"
                "• **சரியான நேரம்**: காலையில் காலை உணவுக்கு **30 முதல் 60 நிமிடங்களுக்கு முன் வெறும் வயிற்றில்** சாப்பிட வேண்டும்.\n"
                "• **முழு மாத்திரையாக விழுங்கவும்**: மாத்திரையை நசுக்கவோ மெல்லவோ கூடாது, தண்ணீருடன் முழுதாக விழுங்கவும்.\n"
                "• **பயன்பாடு**: நெஞ்செரிச்சல், அசிடிட்டி மற்றும் வயிற்றுப் புண் குணமடைய உதவுகிறது."
            ),
            "te": (
                "**పాన్ 40 (పాంటోప్రజోల్) ఎప్పుడు తీసుకోవాలి?**\n\n"
                "• **సమయం**: ఉదయం అల్పాహారానికి **30 నుండి 60 నిమిషాల ముందు ఖాళీ కడుపుతో** వేసుకోవాలి.\n"
                "• **ఎందుకు?**: ఖాళీ కడుపుతో తీసుకుంటేనే ఎసిడిటీని పూర్తిగా నియంత్రిస్తుంది.\n"
                "• **ఉపయోగాలు**: తీవ్రమైన ఎసిడిటీ, గ్యాస్ మరియు కడుపులో మంటను తగ్గిస్తుంది."
            ),
            "ml": (
                "**പാൻ 40 (Pantoprazole) എപ്പോൾ കഴിക്കണം?**\n\n"
                "• **ശരിയായ സമയം**: രാവിലെ പ്രഭാതഭക്ഷണത്തിന് **30-60 മിനിറ്റ് മുമ്പ് വെറും വയറ്റിൽ** കഴിക്കുക.\n"
                "• **ഗുളിക ചവയ്ക്കരുത്**: ഗുളിക വെള്ളത്തോടൊപ്പം മുഴുവനായി വിഴുങ്ങുക.\n"
                "• **ഉപയോഗം**: അസിഡിറ്റി, നെഞ്ചെരിച്ചിൽ, ഗ്യാസ് എന്നിവയ്ക്ക് ആശ്വാസം നൽകുന്നു."
            )
        }
        return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 3. DENGUE FEVER & DIET / FOODS
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "dengue":
        if intent in ["diet_nutrition", "timing_food", "home_remedy"]:
            answers = {
                "en": (
                    "**Dengue Fever Diet & Nutrition Guide (Platelet & Recovery Support):**\n\n"
                    "1. **Essential Hydration (Drink 2.5 - 3 Liters Daily)**:\n"
                    "   • **Tender Coconut Water**: Packed with electrolytes (potassium, sodium) to prevent dehydration.\n"
                    "   • **ORS Solution & Pomegranate Juice**: Restores blood volume and vital micronutrients.\n"
                    "2. **Platelet-Supportive Foods**:\n"
                    "   • **Papaya Leaf Extract**: Fresh papaya leaf juice (15-20 ml twice daily) is clinically shown to aid platelet recovery.\n"
                    "   • **Kiwi & Pomegranate**: Rich in Vitamin C and antioxidants.\n"
                    "3. **Soft, Easily Digestible Meals**:\n"
                    "   • Moong dal khichdi, vegetable dalia, clear vegetable broth, boiled potatoes, and fresh curd/buttermilk.\n"
                    "4. **Foods Strictly to AVOID**:\n"
                    "   • ❌ Oily, deep-fried, and spicy food (irritates the gut and worsens nausea).\n"
                    "   • ❌ Dark red/brown/black foods (chocolates, dark berries) — these can mask internal bleeding in vomit or stool.\n"
                    "   • ❌ Caffeine and carbonated soft drinks.\n"
                    "5. **⚠️ Critical Warning**: Monitor blood platelet counts daily. If platelets fall below 50,000 or if you notice gum bleeding, severe abdominal pain, or black stools, seek hospital emergency care immediately."
                ),
                "kn": (
                    "**ಡೆಂಗ್ಯೂ ಜ್ವರ ಬಂದಾಗ ಸೇವಿಸಬೇಕಾದ ಆಹಾರ ಮತ್ತು ಪಥ್ಯ (ಪ್ಲೇಟ್ಲೆಟ್ ಹೆಚ್ಚಿಸಲು):**\n\n"
                    "1. **ದ್ರವಾಹಾರ ಮತ್ತು ನೀರಿನಂಶ (ದಿನಕ್ಕೆ 2.5 - 3 ಲೀಟರ್ ಕುಡಿಯಿರಿ)**:\n"
                    "   • **ಎಳನೀರು**: ಎಲೆಕ್ಟ್ರೋಲೈಟ್‌ಗಳು ಮತ್ತು ಪೊಟ್ಯಾಸಿಯಮ್‌ನಿಂದ ಸಮೃದ್ಧವಾಗಿದ್ದು ನಿರ್ಜಲೀಕರಣ ತಡೆಯುತ್ತದೆ.\n"
                    "   • **ಓಆರ್‌ಎಸ್ (ORS) ಮತ್ತು ದಾಳಿಂಬೆ ಜ್ಯೂಸ್**: ರಕ್ತದ ಪರಿಚಲನೆ ಮತ್ತು ಶಕ್ತಿ ಹೆಚ್ಚಿಸುತ್ತದೆ.\n"
                    "2. **ಪ್ಲೇಟ್ಲೆಟ್ ಹೆಚ್ಚಿಸುವ ಆಹಾರಗಳು**:\n"
                    "   • **ಪಪ್ಪಾಯಿ ಎಲೆಯ ರಸ**: ದಿನಕ್ಕೆ 15-20 ml ಪಪ್ಪಾಯಿ ಎಲೆಯ ರಸ ಪ್ಲೇಟ್ಲೆಟ್ ಹೆಚ್ಚಿಸಲು ತುಂಬಾ ಸಹಕಾರಿ.\n"
                    "   • **ಕಿವಿ ಹಣ್ಣು (Kiwi) ಮತ್ತು ದಾಳಿಂಬೆ**: ವಿಟಮಿನ್ ಸಿ ಮತ್ತು ರೋಗನಿರೋಧಕ ಶಕ್ತಿ ನೀಡುತ್ತದೆ.\n"
                    "3. **ಸುಲಭವಾಗಿ ಜೀರ್ಣವಾಗುವ ಆಹಾರ**:\n"
                    "   • ಹೆಸರುಬೇಳೆ ಕಿಚಡಿ, ಗಂಜಿ, ಬಿಸಿ ತರಕಾರಿ ಸೂಪ್, ಮೊಸರು ಮತ್ತು ಮಜ್ಜಿಗೆ.\n"
                    "4. **ಯಾವ ಆಹಾರ ತಿನ್ನಬಾರದು?**:\n"
                    "   • ❌ ಹೆಚ್ಚು ಖಾರ, ಮಸಾಲೆ, ಎಣ್ಣೆಯಲ್ಲಿ ಕರಿದ ತಿಂಡಿಗಳು.\n"
                    "   • ❌ ಕಪ್ಪು/ಕಡು ಕೆಂಪು ಬಣ್ಣದ ಆಹಾರಗಳು ಮತ್ತು ಚಾಕೊಲೇಟ್ (ರಕ್ತಸ್ರಾವ ಪರೀಕ್ಷೆಗೆ ಅಡ್ಡಿಪಡಿಸುತ್ತದೆ).\n"
                    "   • ❌ ಟೀ, ಕಾಫಿ ಮತ್ತು ತಂಪು ಪಾನೀಯಗಳು.\n"
                    "5. **⚠️ ಎಚ್ಚರಿಕೆ**: ಪ್ಲೇಟ್ಲೆಟ್ ಸಂಖ್ಯೆಯನ್ನು ಪ್ರತಿದಿನ ಪರೀಕ್ಷಿಸಿ. ಪ್ಲೇಟ್ಲೆಟ್ 50,000 ಕ್ಕಿಂತ ಕಡಿಮೆಯಾದರೆ ಅಥವಾ ವಸಡಿನಲ್ಲಿ ರಕ್ತ, ತೀವ್ರ ಹೊಟ್ಟೆನೋವು ಕಾಣಿಸಿಕೊಂಡರೆ ತಕ್ಷಣ ಆಸ್ಪತ್ರೆಗೆ ದಾಖಲಾಗಿ."
                ),
                "hi": (
                    "**डेंगू बुखार में क्या खाएं और क्या न खाएं (प्लेटलेट्स बढ़ाने की डाइट):**\n\n"
                    "1. **तरल पदार्थ (दिन में 2.5 से 3 लीटर पिएं)**:\n"
                    "   • **नारियल पानी**: इलेक्ट्रोलाइट्स की कमी दूर कर डिहाइड्रेशन से बचाता है।\n"
                    "   • **ओआरएस (ORS) और अनार का जूस**: शरीर को तुरंत ऊर्जा और ताकत देता है।\n"
                    "2. **प्लेटलेट्स बढ़ाने वाले खाद्य पदार्थ**:\n"
                    "   • **पपीते के पत्ते का रस**: 15-20 ml रस सुबह-शाम प्लेटलेट्स तेजी से रिकवर करने में मदद करता है।\n"
                    "   • **कीवी और अनार**: विटामिन सी और एंटीऑक्सीडेंट्स से भरपूर।\n"
                    "3. **हल्का और सुपाच्य भोजन**:\n"
                    "   • मूंग दाल की खिचड़ी, दलिया, सब्जियों का सूप और ताजा छाछ।\n"
                    "4. **इन चीजों से सख्त परहेज करें**:\n"
                    "   • ❌ ज्यादा तला-भुना, मसालेदार और मिर्च वाला खाना।\n"
                    "   • ❌ काले या गहरे लाल रंग के खाद्य पदार्थ (जो आंतरिक ब्लीडिंग के लक्षणों को छिपा सकते हैं)।\n"
                    "   • ❌ चाय, कॉफी और कोल्ड ड्रिंक्स।\n"
                    "5. **⚠️ चेतावनी**: रोज प्लेटलेट काउंट चेक कराएं। यदि प्लेटलेट्स 50,000 से नीचे जाएं या मसूड़ों से खून आए तो तुरंत अस्पताल जाएं।"
                ),
                "ta": (
                    "**டெங்கு காய்ச்சலில் சாப்பிட வேண்டிய மற்றும் தவிர்க்க வேண்டிய உணவுகள்:**\n\n"
                    "1. **நீரேற்றம் (தினம் 3 லிட்டர் திரவம்)**: இளநீர், ஓஆர்எஸ் (ORS) கரைசல், மாதுளை சாறு.\n"
                    "2. **பிளேட்லெட் அதிகரிக்க**: பப்பாளி இலை சாறு (15-20 மி.லி), கிவி பழம்.\n"
                    "3. **எளிதில் செரிக்கும் உணவு**: பாசிப்பருப்பு கிச்சடி, கஞ்சி, காய்கறி சூப்.\n"
                    "4. **தவிர்க்க வேண்டியவை**: அதிக காரம், எண்ணெய் பலகாரங்கள், காபி.\n"
                    "5. **⚠️ எச்சரிக்கை**: பிளேட்லெட் 50,000க்கு கீழ் குறைந்தால் உடனே மருத்துவமனையில் அனுமதிக்கவும்."
                ),
                "te": (
                    "**డెంగ్యూ జ్వరంలో ఆహార నియమాలు (ప్లేట్‌లెట్స్ పెరగడానికి):**\n\n"
                    "1. **ద్రవపదార్థాలు (రోజుకు 3 లీటర్లు)**: కొబ్బరి నీళ్లు, ఓఆర్ఎస్, దానిమ్మ రసం.\n"
                    "2. **ప్లేట్‌లెట్స్ కోసం**: బొప్పాయి ఆకుల రసం (15-20 ml), కివి పండ్లు.\n"
                    "3. **తీసుకోవలసిన ఆహారం**: పెసరపప్పు కిచిడీ, జావ, కూరగాయల సూప్.\n"
                    "4. **తినకూడనివి**: నూనె వస్తువులు, కారం, టీ మరియు కాఫీ.\n"
                    "5. **⚠️ హెచ్చరిక**: ప్లేట్‌లెట్స్ 50,000 కన్నా తగ్గితే వెంటనే ఆసుపత్రికి వెళ్లాలి."
                ),
                "ml": (
                    "**ഡെങ്കിപ്പനിയിൽ കഴിക്കേണ്ട ഭക്ഷണക്രമം (പ്ലേറ്റ്‌ലെറ്റ് വർദ്ധിപ്പിക്കാൻ):**\n\n"
                    "1. **ധാരാളം ദ്രാവകങ്ങൾ**: ഇളനീർ, ഒആർഎസ് ലായനി, മാതളനാരങ്ങ ജ്യൂസ്.\n"
                    "2. **പ്ലേറ്റ്‌ലെറ്റ് കൂടാൻ**: പപ്പായ ഇലച്ചാറ് (15-20 മില്ലി), കിവി പഴം.\n"
                    "3. **എളുപ്പത്തിൽ ദഹിക്കുന്ന ഭക്ഷണം**: കഞ്ഞി, ചെറുപയർ കിച്ചടി, സൂപ്പ്.\n"
                    "4. **ഒഴിവാക്കേണ്ടവ**: എണ്ണയിൽ വറുത്തതും എരിവുള്ളതുമായ ഭക്ഷണങ്ങൾ.\n"
                    "5. **⚠️ അപായ സൂചന**: പ്ലേറ്റ്‌ലെറ്റ് 50,000-ൽ താഴെയായാൽ ഉടൻ അഡ്മിറ്റാകുക."
                )
            }
            return answers.get(actual_lang, answers["en"])

        answers = {
            "en": (
                "**Dengue Fever Clinical Overview & Management:**\n\n"
                "• **Cause**: Viral infection transmitted by the bite of daytime Aedes mosquitoes.\n"
                "• **Key Symptoms**: Sudden high fever (104°F), severe retro-orbital eye pain, intense muscle/joint aches ('breakbone fever'), nausea, and skin rash.\n"
                "• **Management**: Bed rest, oral hydration (tender coconut water, ORS), and Paracetamol for fever control.\n"
                "• **⚠️ STRICT MEDICATION WARNING**: Do NOT take Ibuprofen, Aspirin, or Combiflam in Dengue, as they thin the blood and dramatically increase dangerous internal bleeding risks.\n"
                "• **Emergency Red Flags**: Platelets < 50,000, persistent vomiting, black tarry stools, bleeding gums, or extreme abdominal tenderness."
            ),
            "kn": (
                "**ಡೆಂಗ್ಯೂ ಜ್ವರದ ಚಿಕಿತ್ಸೆ ಮತ್ತು ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು:**\n\n"
                "• **ಕಾರಣ**: ಈಡಿಸ್ ಸೊಳ್ಳೆಗಳ ಕಡಿತದಿಂದ ಹರಡುವ ವೈರಲ್ ಸೋಂಕು.\n"
                "• **ಪ್ರಮುಖ ಲಕ್ಷಣಗಳು**: ಹಠಾತ್ ತೀವ್ರ ಜ್ವರ (104°F), ಕಣ್ಣುಗಳ ಹಿಂಭಾಗದಲ್ಲಿ ನೋವು, ತೀವ್ರ ಮೈಕೈ-ಮೂಳೆ ನೋವು, ವಾಂತಿ ಮತ್ತು ಚರ್ಮದ ಮೇಲೆ ಕೆಂಪು ದದ್ದುಗಳು.\n"
                "• **ಚಿಕಿತ್ಸೆ**: ಸಂಪೂರ್ಣ ವಿಶ್ರಾಂತಿ, ಧಾರಾಳವಾಗಿ ನೀರು-ಎಳನೀರು ಕುಡಿಯುವುದು, ಜ್ವರಕ್ಕೆ ಕೇವಲ ಪ್ಯಾರಾಸಿಟಮಾಲ್ ತೆಗೆದುಕೊಳ್ಳಿ.\n"
                "• **⚠️ ಪ್ರಮುಖ ಎಚ್ಚರಿಕೆ**: ಡೆಂಗ್ಯೂ ಸಮಯದಲ್ಲಿ ಐಬುಪ್ರೊಫೇನ್ (Ibuprofen), ಆಸ್ಪಿರಿನ್ (Aspirin) ಅಥವಾ ಕಾಂಬಿಫ್ಲಾಮ್ ಸೇವಿಸಬೇಡಿ! ಇವು ರಕ್ತವನ್ನು ತೆಳುಗೊಳಿಸಿ ತೀವ್ರ ರಕ್ತಸ್ರಾವಕ್ಕೆ ಕಾರಣವಾಗಬಹುದು.\n"
                "• **ತುರ್ತು ಚಿಹ್ನೆಗಳು**: ಪ್ಲೇಟ್ಲೆಟ್ 50,000 ಕ್ಕಿಂತ ಕಡಿಮೆಯಾಗುವುದು, ವಸಡಿನಲ್ಲಿ ರಕ್ತಸ್ರಾವ, ನಿರಂತರ ವಾಂತಿ ಅಥವಾ ಹೊಟ್ಟೆನೋವು."
            ),
            "hi": (
                "**डेंगू बुखार की जानकारी और सावधानियां:**\n\n"
                "• **कारण**: एडीज मच्छर के काटने से फैलने वाला वायरल संक्रमण।\n"
                "• **लक्षण**: तेज बुखार (104°F), आंखों के पीछे दर्द, जोड़ों और मांसपेशियों में तेज दर्द, उल्टी और दाने।\n"
                "• **इलाज**: पूरा आराम, पर्याप्त नारियल पानी और ओआरएस, बुखार के लिए सिर्फ पैरासिटामोल लें।\n"
                "• **⚠️ सख्त चेतावनी**: डेंगू में ब्रूफेन (Ibuprofen), एस्पिरिन या कॉम्बीफ्लेम बिल्कुल न लें, ये खून को पतला करके ब्लीडिंग का खतरा बढ़ाती हैं।\n"
                "• **खतरे के लक्षण**: प्लेटलेट्स 50,000 से कम होना, मसूड़ों से खून आना या लगातार उल्टी होना।"
            )
        }
        return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 4. DIABETES & DIET / SUGAR CONTROL
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "diabetes":
        answers = {
            "en": (
                "**Diabetes Diet Chart & Blood Sugar Control Plan:**\n\n"
                "1. **Foods to Include Daily (Low Glycemic Index)**:\n"
                "   • **Complex Carbs**: Millets (Ragi, Jowar, Bajra), oats, whole wheat, and brown rice in controlled portions.\n"
                "   • **Proteins**: Moong dal, sprouts, boiled eggs, tofu, paneer, and roasted chana (slows glucose absorption).\n"
                "   • **High-Fiber Vegetables**: Methi (fenugreek), spinach, bitter gourd (karela), cucumbers, ladies' finger (bhindi).\n"
                "   • **Safe Fruits (1 small portion between meals)**: Guava, green apple, papaya, berries. Avoid eating with heavy meals.\n"
                "2. **Foods to STRICTLY Avoid**:\n"
                "   • ❌ Refined white sugar, jaggery, honey, sweets, white bread, and bakery biscuits.\n"
                "   • ❌ Fruit juices, sweetened drinks, and soda (causes sudden glucose spikes).\n"
                "   • ❌ High-GI fruits: Mango, chickoo (sapota), grapes, and bananas in large quantities.\n"
                "3. **Daily Routine**: 30 minutes of brisk walking after dinner, drink 2.5L water, and take diabetes medications on time."
            ),
            "kn": (
                "**ಮಧುಮೇಹ (ಶುಗರ್) ರೋಗಿಗಳಿಗೆ ಆಹಾರ ಪದ್ಧತಿ ಮತ್ತು ಸಲಹೆಗಳು:**\n\n"
                "1. **ದಿನನಿತ್ಯ ಸೇವಿಸಬೇಕಾದ ಉತ್ತಮ ಆಹಾರಗಳು**:\n"
                "   • **ಸಿರಿಧಾನ್ಯಗಳು**: ರಾಗಿ ಮುದ್ದೆ, ಜೋಳದ ರೊಟ್ಟಿ, ಓಟ್ಸ್, ನವಣೆ ಮತ್ತು ಕಂದು ಅಕ್ಕಿ (ಕಡಿಮೆ ಪ್ರಮಾಣದಲ್ಲಿ).\n"
                "   • **ಪ್ರೋಟೀನ್ ಭರಿತ ಆಹಾರ**: ಹೆಸರುಕಾಳು, ಮೊಳಕೆ ಕಾಳುಗಳು, ಬೇಯಿಸಿದ ಮೊಟ್ಟೆ, ಪನ್ನೀರ್ (ಗ್ಲೂಕೋಸ್ ನಿಧಾನವಾಗಿ ಬಿಡುಗಡೆ ಮಾಡುತ್ತದೆ).\n"
                "   • **ತರಕಾರಿಗಳು**: ಮೆಂತ್ಯ ಸೊಪ್ಪು, ಪಾಲಕ್, ಹಾಗಲಕಾಯಿ, ಸೌತೆಕಾಯಿ, ಬೆಂಡೆಕಾಯಿ, ಬೀನ್ಸ್.\n"
                "   • **ಸುರಕ್ಷಿತ ಹಣ್ಣುಗಳು**: ಸೀಬೆಹಣ್ಣು (Guava), ಹಸಿರು ಸೇಬು, ಪರಂಗಿ ಹಣ್ಣು (ಮಧ್ಯಂತರ ಸಮಯದಲ್ಲಿ ಸೇವಿಸಿ).\n"
                "2. **ಸಂಪೂರ್ಣವಾಗಿ ತ್ಯಜಿಸಬೇಕಾದ ಆಹಾರಗಳು**:\n"
                "   • ❌ ಸಕ್ಕರೆ, ಬೆಲ್ಲ, ಜೇನುತುಪ್ಪ, ಸಿಹಿತಿಂಡಿಗಳು, ಮೈದಾ ಪದಾರ್ಥಗಳು ಮತ್ತು ಬೇಕರಿ ಬಿಸ್ಕತ್ತುಗಳು.\n"
                "   • ❌ ಹಣ್ಣಿನ ರಸಗಳು (Fruit juices) ಮತ್ತು ತಂಪು ಪಾನೀಯಗಳು (ತಕ್ಷಣ ಶುಗರ್ ಹೆಚ್ಚಿಸುತ್ತವೆ).\n"
                "   • ❌ ಮಾವಿನಹಣ್ಣು, ಸಪೋಟ, ದ್ರಾಕ್ಷಿ ಮತ್ತು ಬಾಳೆಹಣ್ಣು ಅತಿಯಾಗಿ ತಿನ್ನಬೇಡಿ.\n"
                "3. **ದಿನಚರಿ**: ಊಟದ ನಂತರ 30 ನಿಮಿಷ ವಾಕಿಂಗ್ ಮಾಡಿ ಮತ್ತು ವೈದ್ಯರು ಸೂಚಿಸಿದ ಮಾತ್ರೆಗಳನ್ನು ತಪ್ಪದೇ ಸೇವಿಸಿ."
            ),
            "hi": (
                "**डायबिटीज (शुगर) कंट्रोल डाइट चार्ट:**\n\n"
                "1. **क्या खाना चाहिए (लो ग्लाइसेमिक इंडेक्स फूड्स)**:\n"
                "   • **अनाज**: रागी, ज्वार, बाजरा, ओट्स और चोकर वाला आटा।\n"
                "   • **प्रोटीन**: मूंग दाल, अंकुरित अनाज, उबले अंडे और पनीर (शुगर स्पाइक को रोकता है)।\n"
                "   • **सब्जियां**: मेथी, पालक, करेला, खीरा, भिंडी और लौकी।\n"
                "   • **सुरक्षित फल**: अमरूद, पपीता, सेब और जामुन (भोजन के बीच में सीमित मात्रा में लें)।\n"
                "2. **किन चीजों से परहेज करें**:\n"
                "   • ❌ सफेद चीनी, गुड़, शहद, मिठाइयां और मैदे के बिस्कुट।\n"
                "   • ❌ फलों के जूस और मीठे पेय पदार्थ (ये तेजी से शुगर बढ़ाते हैं)।\n"
                "   • ❌ आम, चीकू, अंगूर और ज्यादा मात्रा में केला।\n"
                "3. **नियम**: रोजाना 30 मिनट टहलें और समय पर दवाएं लें।"
            ),
            "ta": (
                "**சர்க்கரை நோய் (Diabetes) உணவு முறை:**\n\n"
                "• **சாப்பிட வேண்டியவை**: கேழ்வரகு (ராகி), கம்பு, ஓட்ஸ், வெந்தயக் கீரை, பாகற்காய், கொய்யாப்பழம்.\n"
                "• **தவிர்க்க வேண்டியவை**: வெள்ளை சர்க்கரை, வெல்லம், இனிப்புகள், மைதா, பழச்சாறுகள், மாம்பழம்.\n"
                "• **உடற்பயிற்சி**: தினமும் 30 நிமிடம் நடைப்பயிற்சி மேற்கொள்ளவும்."
            ),
            "te": (
                "**డయాబెటిస్ (షుగర్) ఆహార నియమాలు:**\n\n"
                "• **తినవలసినవి**: రాగి, జొన్నలు, ఓట్స్, మెంతి కూర, కాకరకాయ, జామకాయ.\n"
                "• **తినకూడనివి**: చక్కెర, బెల్లం, స్వీట్లు, మైదా, పండ్ల రసాలు, మామిడి పండ్లు.\n"
                "• **రోజూ చేయవలసినవి**: 30 నిమిషాలు వాకింగ్ మరియు మందులు సమయానికి వేసుకోవాలి."
            ),
            "ml": (
                "**പ്രമേഹരോഗികൾക്കുള്ള ഭക്ഷണക്രമം:**\n\n"
                "• **കഴിക്കേണ്ടവ**: റാഗി, ഓട്സ്, ഉലുവ, പാവയ്ക്ക, പേരയ്ക്ക, ഇലക്കറികൾ.\n"
                "• **ഒഴിവാക്കേണ്ടവ**: പഞ്ചസാര, ശർക്കര, മധുരപലഹാരങ്ങൾ, മൈദ, ഫ്രൂട്ട് ജ്യൂസുകൾ.\n"
                "• **വ്യായാമം**: ദിവസവും 30 മിനിറ്റ് നടത്തം ശീലമാക്കുക."
            )
        }
        return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 5. METFORMIN
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "metformin":
        answers = {
            "en": (
                "**Metformin (Glycomet) Timing & Usage Guidelines:**\n\n"
                "• **When to Take**: MUST be taken **with or immediately after meals** (lunch or dinner).\n"
                "• **Why with Meals?**: Taking Metformin on an empty stomach can cause significant nausea, stomach cramps, bloating, and diarrhea. Taking it with food prevents these side effects.\n"
                "• **⚠️ Alcohol Warning**: Do NOT consume alcohol with Metformin, as alcohol drastically increases the risk of rare but dangerous *Lactic Acidosis*.\n"
                "• **Common Sensation**: A harmless mild metallic taste in the mouth is common during the first few weeks."
            ),
            "kn": (
                "**ಮೆಟ್‌ಫಾರ್ಮಿನ್ (ಗ್ಲೈಕೋಮೆಟ್) ತೆಗೆದುಕೊಳ್ಳುವ ಸರಿಯಾದ ವಿಧಾನ:**\n\n"
                "• **ಸರಿಯಾದ ಸಮಯ**: ಊಟ ಮಾಡುವಾಗ ಅಥವಾ **ಊಟವಾದ ತಕ್ಷಣವೇ** ತೆಗೆದುಕೊಳ್ಳಬೇಕು.\n"
                "• **ಊಟದ ಜೊತೆಯೇ ಏಕೆ?**: ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ ತೆಗೆದುಕೊಂಡರೆ ವಾಕರಿಕೆ, ಹೊಟ್ಟೆ ನೋವು, ಅತಿಸಾರ ಮತ್ತು ಗ್ಯಾಸ್ಟ್ರಿಕ್ ಉಂಟಾಗುತ್ತದೆ. ಊಟದ ಜೊತೆ ತೆಗೆದುಕೊಂಡರೆ ಈ ಸಮಸ್ಯೆಗಳು ಬರುವುದಿಲ್ಲ.\n"
                "• **⚠️ ಮದ್ಯಪಾನ ನಿಷೇಧ**: ಮೆಟ್‌ಫಾರ್ಮಿನ್ ಜೊತೆ ಮದ್ಯ ಸೇವಿಸಬಾರದು, ಇದು ಲ್ಯಾಕ್ಟಿಕ್ ಆಸಿಡೋಸಿಸ್ ಎಂಬ ಅಪಾಯಕಾರಿ ಸಮಸ್ಯೆಗೆ ಕಾರಣವಾಗಬಹುದು.\n"
                "• **ಬಾಯಿಯ ರುಚಿ**: ಆರಂಭದ ಕೆಲವು ದಿನಗಳಲ್ಲಿ ಬಾಯಿಯಲ್ಲಿ ಲೋಹದ ರುಚಿ (metallic taste) ಇರಬಹುದು, ಇದು ಸಾಮಾನ್ಯ."
            ),
            "hi": (
                "**मेटफॉर्मिन (ग्लाइकोमेट) लेने का सही समय और नियम:**\n\n"
                "• **लेने का समय**: हमेशा **भोजन के साथ या भोजन के तुरंत बाद** ही लें।\n"
                "• **भोजन के साथ क्यों?**: खाली पेट लेने से पेट दर्द, उल्टी, मतली और दस्त हो सकते हैं। खाने के साथ लेने पर पेट ठीक रहता है।\n"
                "• **⚠️ शराब से परहेज**: मेटफॉर्मिन के साथ शराब बिल्कुल न पिएं, इससे लैक्टिक एसिडोसिस का गंभीर खतरा होता है।\n"
                "• **सामान्य बात**: शुरुआत में मुंह में हल्का धातु जैसा स्वाद (metallic taste) आना सामान्य है।"
            )
        }
        return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 6. CETIRIZINE
    # ──────────────────────────────────────────────────────────────────────────
    if topic == "cetirizine":
        answers = {
            "en": (
                "**Cetirizine (Cetzine / Okacet 10mg) Usage & Safety Guide:**\n\n"
                "• **Best Time to Take**: Best taken **at night before bedtime**, because it commonly causes mild drowsiness and relaxation.\n"
                "• **Driving & Machinery Alert**: ⚠️ Avoid driving vehicles or operating machinery after taking Cetirizine due to slower reflexes and sleepiness.\n"
                "• **Used For**: Allergic rhinitis, runny nose, sneezing, pollen allergy, hives, skin itching, and watery eyes.\n"
                "• **Dosage**: Standard adult dose is 1 tablet (10mg) once daily. Do not exceed 10mg per day."
            ),
            "kn": (
                "**ಸೆಟ್ರಿಜಿನ್ (ಸಿಟ್ರಿಜಿನ್ 10mg) ಬಳಕೆ ಮತ್ತು ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು:**\n\n"
                "• **ತೆಗೆದುಕೊಳ್ಳುವ ಸಮಯ**: **ರಾತ್ರಿ ಮಲಗುವ ಮುನ್ನ** ತೆಗೆದುಕೊಳ್ಳುವುದು ಉತ್ತಮ, ಏಕೆಂದರೆ ಇದು ತೂಕಡಿಕೆ ಮತ್ತು ನಿದ್ದೆಯನ್ನು ಉಂಟುಮಾಡುತ್ತದೆ.\n"
                "• **ವಾಹನ ಚಾಲನೆ ಎಚ್ಚರಿಕೆ**: ⚠️ ಸೆಟ್ರಿಜಿನ್ ಸೇವಿಸಿದ ನಂತರ ವಾಹನ ಚಾಲನೆ ಮಾಡಬೇಡಿ ಅಥವಾ ಅಪಾಯಕಾರಿ ಯಂತ್ರೋಪಕರಣಗಳನ್ನು ನಿರ್ವಹಿಸಬೇಡಿ.\n"
                "• **ಉಪಯೋಗ**: ಅಲರ್ಜಿ, ನೆಗಡಿ, ಸೀನು, ಗಂಟಲು ತುರಿಕೆ, ಚರ್ಮದ ದದ್ದುಗಳು ಮತ್ತು ಕಣ್ಣಿನಲ್ಲಿ ನೀರು ಬರುವುದನ್ನು ನಿವಾರಿಸುತ್ತದೆ.\n"
                "• **ಪ್ರಮಾಣ**: ವಯಸ್ಕರಿಗೆ ದಿನಕ್ಕೆ 1 ಮಾತ್ರೆ (10mg) ಮಾತ್ರ."
            ),
            "hi": (
                "**सिट्रिजिन (10mg) उपयोग और सावधानियां:**\n\n"
                "• **लेने का समय**: इसे **रात को सोने से पहले** लेना सबसे अच्छा है, क्योंकि इससे हल्की नींद और सुस्ती आती है।\n"
                "• **गाड़ी चलाने से बचें**: ⚠️ दवा लेने के बाद वाहन न चलाएं और भारी मशीनों पर काम न करें।\n"
                "• **उपयोग**: सर्दी, छींक, नाक बहना, एलर्जी, खुजली और आंखों से पानी आने पर उपयोगी।\n"
                "• **खुराक**: वयस्कों के लिए दिन में केवल 1 गोली (10mg) पर्याप्त है।"
            )
        }
        return answers.get(actual_lang, answers["en"])

    # ──────────────────────────────────────────────────────────────────────────
    # 7. FEVER / COLD & HOME CARE
    # ──────────────────────────────────────────────────────────────────────────
    if topic in ["fever", "cough_cold"]:
        answers = {
            "en": (
                "**Clinical Care & Home Remedies for Fever and Cold:**\n\n"
                "1. **Immediate Relief Steps**:\n"
                "   • **Hydration**: Drink warm water, herbal soups, and tender coconut water to stay hydrated.\n"
                "   • **Fever Management**: Take Paracetamol (Dolo 650) every 6 hours if temperature is above 100°F (37.8°C).\n"
                "   • **Cold Compress / Sponging**: Use room temperature tap water on the forehead, neck, and armpits. Never use ice water.\n"
                "   • **Congestion Relief**: Steam inhalation with eucalyptus oil and warm saline gargling twice daily for throat irritation.\n"
                "2. **What to Eat**: Moong dal khichdi, warm oats, vegetable soup, and ginger tea with honey.\n"
                "3. **⚠️ When to See a Doctor Immediately**:\n"
                "   • Fever exceeding 103°F (39.4°C) or not responding to paracetamol.\n"
                "   • Fever lasting more than 3 consecutive days.\n"
                "   • Severe shortness of breath, chest congestion, or stiff neck."
            ),
            "kn": (
                "**ಜ್ವರ ಮತ್ತು ನೆಗಡಿಗೆ ಸೂಕ್ತ ಮನೆಮದ್ದು ಹಾಗೂ ಆರೈಕೆ:**\n\n"
                "1. **ತಕ್ಷಣ ಮಾಡಬೇಕಾದ ಕ್ರಮಗಳು**:\n"
                "   • **ದ್ರವಾಹಾರ**: ಬೆಚ್ಚಗಿನ ನೀರು, ರಸಂ, ಬಿಸಿ ಸೂಪ್ ಮತ್ತು ಎಳನೀರು ಕುಡಿಯಿರಿ.\n"
                "   • **ಜ್ವರ ನಿಯಂತ್ರಣ**: ಮೈ ಉಷ್ಣತೆ 100°F ಗಿಂತ ಹೆಚ್ಚಿದ್ದರೆ ಪ್ಯಾರಾಸಿಟಮಾಲ್ (ಡೋಲೋ 650) ಮಾತ್ರೆ ಸೇವಿಸಿ.\n"
                "   • **ತಣ್ಣೀರಿನ ಪಟ್ಟಿ**: ಕೋಣೆಯ ಉಷ್ಣತೆಯ ಸಾಮಾನ್ಯ ನೀರಿನಲ್ಲಿ ಬಟ್ಟೆ ಒದ್ದೆ ಮಾಡಿ ಹಣೆಯ ಮೇಲೆ ಪಟ್ಟಿ ಹಾಕಿ. ಐಸ್ ನೀರು ಬಳಸಬೇಡಿ.\n"
                "   • **ಆವಿ ಹಿಡಿಯುವುದು**: ಗಂಟಲು ನೋವು ಮತ್ತು ಮೂಗು ಕಟ್ಟಿದ್ದರೆ ದಿನಕ್ಕೆ 2 ಬಾರಿ ಬಿಸಿ ನೀರಿನ ಆವಿ ಹಿಡಿಯಿರಿ ಮತ್ತು ಉಪ್ಪು ನೀರಿನಿಂದ ಗಂಟಲು ಮುಕ್ಕಳಿಸಿ.\n"
                "2. **ಸೇವಿಸಬೇಕಾದ ಆಹಾರ**: ಹೆಸರುಬೇಳೆ ಕಿಚಡಿ, ಗಂಜಿ, ಬಿಸಿ ರಸಂ ಮತ್ತು ಶುಂಠಿ-ಜೇನುತುಪ್ಪ ಚಹಾ.\n"
                "3. **⚠️ ತಕ್ಷಣ ವೈದ್ಯರನ್ನು ಯಾವಾಗ ಭೇಟಿ ಮಾಡಬೇಕು?**:\n"
                "   • ಜ್ವರ ಸತತ 3 ದಿನಗಳಿಗಿಂತ ಹೆಚ್ಚು ಮುಂದುವರಿದರೆ.\n"
                "   • ಉಸಿರಾಟದ ತೊಂದರೆ, ಎದೆನೋವು ಅಥವಾ ಕುತ್ತಿಗೆ ಬಿಗಿತ ಕಾಣಿಸಿಕೊಂಡರೆ."
            ),
            "hi": (
                "**बुखार और सर्दी-जुकाम के लिए तुरंत राहत और घरेलू उपाय:**\n\n"
                "1. **प्राथमिक उपचार**:\n"
                "   • **हाइड्रेशन**: गुनगुना पानी, सूप, काढ़ा और नारियल पानी पिएं।\n"
                "   • **बुखार की दवा**: तापमान 100°F से अधिक होने पर पैरासिटामोल (डोलो 650) लें।\n"
                "   • **गीली पट्टी**: माथे पर सामान्य पानी की ठंडी पट्टी रखें (बर्फ का पानी न लगाएं)।\n"
                "   • **भाप और गरारे**: दिन में 2 बार भाप लें और गुनगुने नमक के पानी से गरारे करें।\n"
                "2. **भोजन**: मूंग दाल की खिचड़ी, दलिया और अदरक-तुलसी की चाय।\n"
                "3. **⚠️ डॉक्टर को कब दिखाएं**:\n"
                "   • बुखार 3 दिन से ज्यादा रहे या 103°F से ऊपर चला जाए।\n"
                "   • सांस लेने में तकलीफ या सीने में भारीपन हो।"
            )
        }
        return answers.get(actual_lang, answers["en"])

    return None
