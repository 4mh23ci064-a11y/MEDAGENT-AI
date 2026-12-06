import json
import os
import math
import re
from collections import Counter
from typing import List, Dict, Any, Optional, Set
from .multilingual_medical_data import MULTILINGUAL_KEYWORDS, find_matched_entry

KB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "medical_kb.json")

# Common conversational and non-medical stop words across languages
STOP_WORDS: Set[str] = {
    # English conversational & grammatical words
    "hi", "hello", "hey", "howdy", "greetings", "how", "are", "you", "good", "morning",
    "afternoon", "evening", "night", "thanks", "thank", "thx", "bye", "goodbye", "cya",
    "ok", "okay", "yes", "yeah", "yep", "no", "nope", "what", "is", "it", "its", "the",
    "a", "an", "and", "or", "in", "on", "at", "to", "for", "of", "with", "me", "my",
    "do", "does", "did", "can", "could", "would", "should", "tell", "explain", "about",
    "please", "pls", "help", "there", "here", "doing", "welcome", "see", "later", "take",
    "care", "fine", "well", "great", "awesome", "nice", "day", "much", "many", "more",
    "any", "some", "who", "whom", "where", "when", "why", "which", "that", "this",
    "artificial", "intelligence", "computer", "weather", "today", "tomorrow",

    # Kannada conversational words
    "ಹಾಯ್", "ಹಲೋ", "ನಮಸ್ಕಾರ", "ಶುಭೋದಯ", "ಹೇಗಿದ್ದೀರ", "ಧನ್ಯವಾದಗಳು", "ಧನ್ಯವಾದ", "ಬೈ",
    "ಏನು", "ಹೇಗೆ", "ಯಾಕೆ", "ಯಾರು", "ಎಲ್ಲಿ", "ಯಾವಾಗ", "ಸರಿ", "ಆಯ್ತು",

    # Hindi conversational words
    "नमस्ते", "हाय", "हेलो", "शुभ प्रभात", "कैसे", "हो", "हैं", "धन्यवाद", "अलविदा",
    "क्या", "क्यों", "कहाँ", "कब", "कौन", "ठीक", "अच्छा",

    # Tamil conversational words
    "வணக்கம்", "காலை வணக்கம்", "நன்றி", "போய் வருகிறேன்", "எப்படி", "இருக்கிறீர்கள்",
    "என்ன", "ஏன்", "எங்கே", "எப்போது",

    # Telugu conversational words
    "నమస్కారం", "హలో", "ధన్యవాదాలు", "ఎలా", "ఉన్నారు", "ఏమిటి", "ఎందుకు", "ఎక్కడ",

    # Malayalam conversational words
    "നമസ്കാരം", "ഹലോ", "നന്ദി", "സുഖമാണോ", "എന്ത്", "എന്തുകൊണ്ട്", "എവിടെ"
}


class MedicalRAGEngine:
    def __init__(self):
        self.kb: Dict[str, Any] = {"conditions": [], "medications": []}
        self.documents: List[Dict[str, Any]] = []
        self._load_knowledge_base()

    def _load_knowledge_base(self):
        try:
            if os.path.exists(KB_PATH):
                with open(KB_PATH, "r", encoding="utf-8") as f:
                    self.kb = json.load(f)
            self._index_documents()
        except Exception as e:
            print(f"Error loading medical KB: {e}")

    def _index_documents(self):
        self.documents = []
        # Index Conditions
        for cond in self.kb.get("conditions", []):
            content_text = f"{cond['name']} {cond['category']} {cond['summary']} {' '.join(cond.get('symptoms', []))} {' '.join(cond.get('red_flags', []))} {' '.join(cond.get('self_care', []))}"
            aliases = []
            cid = f"cond_{cond['id']}"
            if cid in MULTILINGUAL_KEYWORDS:
                aliases.extend(MULTILINGUAL_KEYWORDS[cid])

            full_text = (content_text + " " + " ".join(aliases)).lower()
            tokens = self._tokenize(full_text)
            title_tokens = set(self._tokenize(cond["name"]))

            self.documents.append({
                "id": cid,
                "type": "condition",
                "title": cond["name"],
                "category": cond.get("category", ""),
                "summary": cond.get("summary", ""),
                "urgency_level": cond.get("urgency_level", "GENERAL"),
                "symptoms": cond.get("symptoms", []),
                "red_flags": cond.get("red_flags", []),
                "self_care": cond.get("self_care", []),
                "when_to_seek_care": cond.get("when_to_seek_care", ""),
                "sources": cond.get("sources", []),
                "aliases": aliases,
                "tokens": set(tokens),
                "title_tokens": title_tokens,
                "token_counts": Counter(tokens),
                "text": full_text,
                "raw_item": cond
            })

        # Index Medications
        for med in self.kb.get("medications", []):
            side_effects_str = " ".join(med.get("side_effects", {}).get("common", [])) + " " + " ".join(med.get("side_effects", {}).get("serious", []))
            interactions_str = " ".join([i.get("interacting_substance", "") + " " + i.get("description", "") for i in med.get("interactions", [])])
            content_text = f"{med['name']} {med['generic_name']} {' '.join(med.get('brand_names', []))} {med.get('drug_class', '')} {med.get('purpose', '')} {med.get('mechanism', '')} {' '.join(med.get('standard_precautions', []))} {side_effects_str} {interactions_str}"

            aliases = []
            mid = f"med_{med['id']}"
            if mid in MULTILINGUAL_KEYWORDS:
                aliases.extend(MULTILINGUAL_KEYWORDS[mid])

            full_text = (content_text + " " + " ".join(aliases)).lower()
            tokens = self._tokenize(full_text)
            title_tokens = set(self._tokenize(f"{med['name']} {med.get('generic_name', '')} {' '.join(med.get('brand_names', []))}"))

            self.documents.append({
                "id": mid,
                "type": "medication",
                "title": f"{med['name']} ({med['generic_name']})",
                "category": med.get("drug_class", ""),
                "summary": med.get("purpose", ""),
                "urgency_level": "GENERAL",
                "brand_names": med.get("brand_names", []),
                "precautions": med.get("standard_precautions", []),
                "side_effects": med.get("side_effects", {}),
                "interactions": med.get("interactions", []),
                "questions_for_doctor": med.get("questions_for_doctor", []),
                "sources": med.get("sources", []),
                "aliases": aliases,
                "tokens": set(tokens),
                "title_tokens": title_tokens,
                "token_counts": Counter(tokens),
                "text": full_text,
                "raw_item": med
            })

    def _tokenize(self, text: str) -> List[str]:
        """Split on whitespace and punctuation into clean word tokens."""
        return [w.strip() for w in re.split(r'[\s,.;:!?()\[\]\'\"`/\-\\_+]+', text.lower()) if len(w.strip()) > 1]

    def search(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """
        High-precision medical RAG search.
        Returns documents ONLY if the query contains genuine medical terms or direct condition/medication matches.
        Conversational greetings, general questions, and stop words return empty list ([]).
        """
        query_tokens = self._tokenize(query)
        if not query_tokens:
            return []

        # Filter out conversational stop words
        meaningful_tokens = [t for t in query_tokens if t not in STOP_WORDS]

        # Check direct multilingual clinical keyword match (e.g. "dolo 650", "dengue", "sugar")
        direct_match_id = find_matched_entry(query)

        # If no direct match and no meaningful medical keywords, return empty list!
        if not direct_match_id and not meaningful_tokens:
            return []

        q_lower = query.lower()
        scored_docs = []

        for doc in self.documents:
            score = 0.0

            # Direct multilingual match boost
            if direct_match_id and doc["id"] == direct_match_id:
                score += 100.0

            # Match aliases with whole word boundaries
            for alias in doc.get("aliases", []):
                alias_clean = alias.strip().lower()
                if len(alias_clean) >= 3 and alias_clean in q_lower:
                    # Verify boundary to avoid partial substring hits
                    pattern = r'(?:\b|^)' + re.escape(alias_clean) + r'(?:\b|$)'
                    if re.search(pattern, q_lower):
                        score += 40.0

            # Title whole-token match boost
            for token in meaningful_tokens:
                if token in doc["title_tokens"]:
                    score += 25.0

            # Document whole-token occurrences
            for token in meaningful_tokens:
                if token in doc["tokens"]:
                    count = doc["token_counts"].get(token, 1)
                    score += 4.0 + math.log(1 + count)

            # Require minimum meaningful score threshold to eliminate random noise
            if score >= 8.0:
                scored_docs.append((score, doc))

        scored_docs.sort(key=lambda x: x[0], reverse=True)
        results = []
        for score, doc in scored_docs[:top_k]:
            results.append({
                "id": doc["id"],
                "type": doc["type"],
                "title": doc["title"],
                "category": doc["category"],
                "summary": doc["summary"],
                "urgency_level": doc.get("urgency_level", "GENERAL"),
                "score": round(score, 2),
                "sources": doc.get("sources", []),
                "symptoms": doc.get("symptoms", []),
                "red_flags": doc.get("red_flags", []),
                "self_care": doc.get("self_care", []),
                "raw_item": doc["raw_item"]
            })
        return results

    def get_medication_by_name(self, name: str) -> Optional[Dict[str, Any]]:
        name_clean = name.strip().lower()
        for doc in self.documents:
            if doc["type"] == "medication":
                raw = doc["raw_item"]
                if (raw["name"].lower() == name_clean or 
                    raw["generic_name"].lower() == name_clean or 
                    any(b.lower() == name_clean for b in raw.get("brand_names", []))):
                    return raw
        # Fallback partial search
        results = self.search(name, top_k=1)
        if results and results[0]["type"] == "medication":
            return results[0]["raw_item"]
        return None

rag_engine = MedicalRAGEngine()
