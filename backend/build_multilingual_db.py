# Script to enrich multilingual_medical_data.py with all conditions and medications
import os

new_entries = {
    "med_ibuprofen": {
        "en": (
            "### 💊 Medication Guide: Ibuprofen (Brufen / Combiflam)\n\n"
            "**Category & Purpose**: NSAID (Non-Steroidal Anti-Inflammatory Drug). Relieves inflammatory pain, swelling, toothache, arthritis, back pain, and menstrual cramps.\n\n"
            "**Standard Adult Dosage**: 400mg every 6 to 8 hours as needed. Maximum daily dose is 1,200mg without prescription (or 2,400mg under doctor supervision).\n\n"
            "**Critical Precautions**:\n"
            "- ALWAYS take with food or milk to protect stomach lining.\n"
            "- ⚠️ NEVER take in Dengue fever (causes severe internal bleeding).\n"
            "- Avoid if you have stomach ulcers, kidney disease, or uncontrolled high blood pressure.\n\n"
            "*MedAgent AI provides clinical guidance. Consult a doctor for prolonged pain.*"
        ),
        "kn": (
            "### 💊 ಔಷಧಿ ಮಾಹಿತಿ: ಇಬುಪ್ರೊಫೇನ್ (ಬ್ರೂಫೆನ್ / ಕಾಂಬಿಫ್ಲಾಮ್)\n\n"
            "**ವರ್ಗ ಮತ್ತು ಉಪಯೋಗ**: ಉರಿಯೂತ ಹಾಗೂ ನೋವು ನಿವಾರಕ (NSAID). ತಲೆನೋವು, ಮೈಕೈನೋವು, ಹಲ್ಲುನೋವು, ಕೀಲುನೋವು ಮತ್ತು ಊತ ಕಡಿಮೆ ಮಾಡಲು ಬಳಸಲಾಗುತ್ತದೆ.\n\n"
            "**ಸಾಮಾನ್ಯ ಪ್ರಮಾಣ**: 400mg ಮಾತ್ರೆ ದಿನಕ್ಕೆ 2 ಅಥವಾ 3 ಬಾರಿ, ಯಾವಾಗಲೂ ಊಟದ ನಂತರವೇ ತೆಗೆದುಕೊಳ್ಳಬೇಕು.\n\n"
            "**ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು**:\n"
            "- ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ ಎಂದಿಗೂ ಸೇವಿಸಬೇಡಿ (ಹೊಟ್ಟೆಯಲ್ಲಿ ಹುಣ್ಣು / ಅಸಿಡಿಟಿ ಉಂಟಾಗಬಹುದು).\n"
            "- ⚠️ ಡೆಂಗ್ಯೂ ಜ್ವರವಿದ್ದಾಗ ಇಬುಪ್ರೊಫೇನ್ ಸೇವಿಸಬೇಡಿ! (ರಕ್ತಸ್ರಾವದ ಅಪಾಯ ಹೆಚ್ಚುತ್ತದೆ).\n"
            "- ಗ್ಯಾಸ್ಟ್ರಿಕ್, ಅಲ್ಸರ್ ಅಥವಾ ಕಿಡ್ನಿ ಸಮಸ್ಯೆ ಇರುವವರು ವೈದ್ಯರ ಸಲಹೆ ಪಡೆಯಿರಿ.\n\n"
            "*ವೈದ್ಯರ ಸಲಹೆಯಂತೆ ಮಾತ್ರ ಔಷಧಿ ಬಳಸಿ.*"
        ),
        "hi": (
            "### 💊 दवा जानकारी: आइबुप्रोफेन (ब्रुफेन / कॉम्बीफ्लाम)\n\n"
            "**श्रेणी और उपयोग**: दर्द और सूजन कम करने वाली दवा (NSAID)। सिरदर्द, दांत दर्द, जोड़ों के दर्द और सूजन में उपयोगी।\n\n"
            "**खुराक**: 400mg दिन में 2 बार, हमेशा भोजन के बाद।\n\n"
            "**ज़रूरी सावधानियां**:\n"
            "- खाली पेट कभी न लें, हमेशा खाने या दूध के साथ लें।\n"
            "- ⚠️ डेंगू के बुखार में आइबुप्रोफेन या कॉम्बीफ्लाम कभी न लें।\n"
            "- पेट में अल्सर या एसिडिटी के मरीज़ डॉक्टर से सलाह लें।\n\n"
            "*दवा लेने से पहले डॉक्टर से परामर्श अवश्य लें।*"
        ),
        "ta": (
            "### 💊 மருந்து தகவல்: ஐபுப்ரூஃபன் (ப்ரூஃபென்)\n\n"
            "**பயன்பாடு**: மூட்டு வலி, உடல் வலி, தலைவலி மற்றும் வீக்கத்தைக் குறைக்க உதவுகிறது.\n\n"
            "**முக்கிய குறிப்பு**: எப்போதும் உணவுக்குப் பின்னரே உட்கொள்ள வேண்டும். ⚠️ டெங்கு காய்ச்சலில் இதை உட்கொள்ளக் கூடாது."
        ),
        "te": (
            "### 💊 మందుల సమాచారం: ఐబుప్రోఫెన్ (బ్రూఫెన్)\n\n"
            "**ఉపయోగం**: కీళ్ల నొప్పులు, వాపు మరియు తలనొప్పి తగ్గించడానికి వాడతారు.\n\n"
            "**జాగ్రత్తలు**: ఎప్పుడూ ఖాళీ కడుపుతో తీసుకోకూడదు, భోజనం తర్వాతే తీసుకోవాలి. ⚠️ డెంగ్యూ జ్వరంలో వాడకూడదు."
        ),
        "ml": (
            "### 💊 മരുന്ന് വിവരം: ഐബുപ്രോഫെൻ (ബ്രൂഫെൻ)\n\n"
            "**ഉപയോഗം**: വേദനയും നീർക്കെട്ടും കുറയ്ക്കാൻ ഉപയോഗിക്കുന്നു.\n\n"
            "**ശ്രദ്ധിക്കുക**: ഒരിക്കലും വെറുംവയറ്റിൽ കഴിക്കരുത്. ⚠️ ഡെങ്കിപ്പനിയിൽ കഴിക്കരുത്."
        )
    },

    "med_pantoprazole": {
        "en": (
            "### 💊 Medication Guide: Pantoprazole (Pan 40 / Pantocid)\n\n"
            "**Category & Purpose**: Proton Pump Inhibitor (PPI). Effectively reduces excess stomach acid production for GERD, acid reflux, heartburn, gastritis, and peptic ulcers.\n\n"
            "**Standard Adult Dosage**: 40mg once daily in the morning, 30 to 60 minutes BEFORE breakfast with water.\n\n"
            "**Important Precautions**:\n"
            "- Swallow tablet whole; do not crush or chew.\n"
            "- Long-term continuous use (>3 months) can decrease Vitamin B12, magnesium, and calcium absorption.\n"
            "- Avoid excessive spicy, fried foods, and coffee for better recovery.\n\n"
            "*MedAgent AI provides clinical guidance.*"
        ),
        "kn": (
            "### 💊 ಔಷಧಿ ಮಾಹಿತಿ: ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್ (ಪ್ಯಾನ್ 40 / ಪ್ಯಾಂಟೊಸಿಡ್)\n\n"
            "**ವರ್ಗ ಮತ್ತು ಉಪಯೋಗ**: ಅಸಿಡಿಟಿ ಮತ್ತು ಗ್ಯಾಸ್ಟ್ರಿಕ್ ನಿವಾರಕ. ಎದೆಯುರಿ, ಹೊಟ್ಟೆ ಉರಿ, ಅಸಿಡಿಟಿ ಮತ್ತು ಅಲ್ಸರ್ ನಿವಾರಿಸಲು ಬಳಸಲಾಗುತ್ತದೆ.\n\n"
            "**ಬಳಕೆಯ ವಿಧಾನ**: ಬೆಳಗ್ಗೆ ತಿಂಡಿಗಿಂತ 30 ನಿಮಿಷ ಮುಂಚಿತವಾಗಿ, ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ 1 ಮಾತ್ರೆ (40mg) ನೀರಿನೊಂದಿಗೆ ನುಂಗಬೇಕು.\n\n"
            "**ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು**:\n"
            "- ಮಾತ್ರೆಯನ್ನು ಅಗಿಯಬೇಡಿ, ಪೂರ್ತಿಯಾಗಿ ನುಂಗಿ.\n"
            "- ಅತಿಯಾದ ಖಾರ, ಎಣ್ಣೆ ಪದಾರ್ಥ ಮತ್ತು ಟೀ-ಕಾಫಿ ಕಡಿಮೆ ಮಾಡಿ.\n"
            "- ಹಲವು ತಿಂಗಳುಗಳ ಕಾಲ ಸತತವಾಗಿ ವೈದ್ಯರ ಸಲಹೆಯಿಲ್ಲದೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.\n\n"
            "*ಮೆಡ್‌ಏಜೆಂಟ್ AI: ನಿಯಮಿತ ಆರೋಗ್ಯಕರ ಆಹಾರ ಪಾಲಿಸಿ.*"
        ),
        "hi": (
            "### 💊 दवा जानकारी: पैंटोप्राजोल (पैन 40 / पैन-डी)\n\n"
            "**श्रेणी और उपयोग**: एसिडिटी और गैस की मुख्य दवा। सीने में जलन, खट्टी डकार, पेट में जलन और अल्सर में राहत देती है।\n\n"
            "**सेवन का सही तरीका**: सुबह नाश्ते से 30 से 45 मिनट पहले, खाली पेट पानी के साथ एक गोली (40mg)।\n\n"
            "**सावधानियां**: गोली को चबाएं नहीं, साबुत निगलें। अत्यधिक तीखा और तला-भुना खाने से बचें।\n\n"
            "*डॉक्टर की सलाह से ही नियमित दवा लें।*"
        ),
        "ta": (
            "### 💊 மருந்து தகவல்: பான்டோபிரசோல் (பான் 40)\n\n"
            "**பயன்பாடு**: அசிடிட்டி, நெஞ்செரிச்சல் மற்றும் இரைப்பை புண்களைக் குணப்படுத்த உதவுகிறது.\n\n"
            "**சாப்பிடும் முறை**: காலையில் காலை உணவுக்கு 30 நிமிடங்களுக்கு முன், வெறும் வயிற்றில் ஒரு மாத்திரை சாப்பிடவும்."
        ),
        "te": (
            "### 💊 మందుల సమాచారం: పాంటోప్రజోల్ (పాన్ 40)\n\n"
            "**ఉపయోగం**: ఎసిడిటీ, గ్యాస్ మరియు కడుపులో మంట తగ్గించడానికి వాడతారు.\n\n"
            "**వాడే విధానం**: ఉదయం అల్పాహారానికి 30 నిమిషాల ముందు ఖాళీ కడుపుతో వేసుకోవాలి."
        ),
        "ml": (
            "### 💊 മരുന്ന് വിവരം: പാന്റോപ്രാസോൾ (പാൻ 40)\n\n"
            "**ഉപയോഗം**: അസിഡിറ്റി, നെഞ്ചെരിച്ചിൽ, ഗ്യാസ് പ്രശ്നങ്ങൾ എന്നിവയ്ക്ക്.\n\n"
            "**കഴിക്കേണ്ട രീതി**: രാവിലെ പ്രഭാതഭക്ഷണത്തിന് അരമണിക്കൂർ മുൻപ് വെറുംവയറ്റിൽ കഴിക്കുക."
        )
    },

    "med_azithromycin": {
        "en": (
            "### 💊 Medication Guide: Azithromycin (Azee 500 / Azicip)\n\n"
            "**Category & Purpose**: Macrolide Antibiotic. Treats bacterial infections including throat infections, tonsillitis, chest infections (bronchitis, pneumonia), ear infections, and typhoid.\n\n"
            "**Standard Adult Dosage**: 500mg once daily for 3 consecutive days (or 500mg on day 1 followed by 250mg on days 2-5). Take 1 hour before or 2 hours after meals.\n\n"
            "**Important Precautions**:\n"
            "- ALWAYS complete the full 3 or 5-day course, even if you feel better after day 1 (prevents antibiotic resistance).\n"
            "- Does NOT work against viral infections like common cold or flu.\n"
            "- Do not take antacids containing aluminum or magnesium at the same time.\n\n"
            "*Antibiotics require a registered medical prescription.*"
        ),
        "kn": (
            "### 💊 ಔಷಧಿ ಮಾಹಿತಿ: ಅಜಿತ್ರೊಮೈಸಿನ್ (ಎಜಿ 500)\n\n"
            "**ವರ್ಗ ಮತ್ತು ಉಪಯೋಗ**: ಶಕ್ತಿಯುತ ಆಂಟಿಬಯೋಟಿಕ್. ಗಂಟಲು ಸೋಂಕು, ಕೆಮ್ಮು, ಬ್ರಾಂಕೈಟಿಸ್, ಕಿವಿ ಸೋಂಕು ಮತ್ತು ಬ್ಯಾಕ್ಟೀರಿಯಾ ಸೋಂಕುಗಳಿಗೆ ಬಳಸಲಾಗುತ್ತದೆ.\n\n"
            "**ಸಾಮಾನ್ಯ ಪ್ರಮಾಣ**: 500mg ದಿನಕ್ಕೆ 1 ಬಾರಿ, ಸತತವಾಗಿ 3 ದಿನಗಳ ಕಾಲ. ಊಟಕ್ಕೆ 1 ಗಂಟೆ ಮುಂಚೆ ಅಥವಾ ಊಟದ 2 ಗಂಟೆ ನಂತರ ತೆಗೆದುಕೊಳ್ಳಿ.\n\n"
            "**ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು**:\n"
            "- 1 ದಿನದಲ್ಲಿ ಗುಣವಾದರೂ ಕೋರ್ಸ್ (3 ದಿನಗಳು) ಪೂರ್ತಿ ಮುಗಿಸಬೇಕು (ಇಲ್ಲದಿದ್ದರೆ ಬ್ಯಾಕ್ಟೀರಿಯಾ ನಿರೋಧಕತೆ ಉಂಟಾಗುತ್ತದೆ).\n"
            "- ಇದು ಕೇವಲ ಬ್ಯಾಕ್ಟೀರಿಯಾ ಸೋಂಕಿಗೆ ಮಾತ್ರ, ಸಾಮಾನ್ಯ ನೆಗಡಿ/ವೈರಲ್‌ಗೆ ಅಲ್ಲ.\n\n"
            "*ವೈದ್ಯರ ಸಲಹೆಯಿಲ್ಲದೆ ಆಂಟಿಬಯೋಟಿಕ್ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ.*"
        ),
        "hi": (
            "### 💊 दवा जानकारी: एजिथ्रोमाइसिन (एजी 500)\n\n"
            "**श्रेणी और उपयोग**: एंटीबायोटिक दवा। गले का इन्फेक्शन, टॉन्सिल, फेफड़ों का इन्फेक्शन, निमोनिया और ब्रोंकाइटिस में कारगर।\n\n"
            "**खुराक**: 500mg की एक गोली दिन में एक बार, लगातार 3 दिन। भोजन से 1 घंटा पहले या 2 घंटे बाद लें।\n\n"
            "**सावधानियां**: 3 दिन का पूरा कोर्स खत्म करें, बीच में न छोड़ें। सामान्य सर्दी-जुकाम में एंटीबायोटिक काम नहीं करती।\n\n"
            "*हमेशा डॉक्टर के पर्चे पर ही एंटीबायोटिक लें।*"
        ),
        "ta": (
            "### 💊 மருந்து தகவல்: அசித்ரோமைசின் (Azee 500)\n\n"
            "**பயன்பாடு**: தொண்டை தொற்று, மார்பு சளி மற்றும் பாக்டீரியா தொற்றுகளைக் குணப்படுத்தும் ஆன்டிபயாடிக்.\n\n"
            "**முக்கிய குறிப்பு**: மருத்துவர் கூறிய 3 நாள் கால அளவை முழுமையாக முடிக்க வேண்டும்."
        ),
        "te": (
            "### 💊 మందుల సమాచారం: అజిత్రోమైసిన్ (Azee 500)\n\n"
            "**ఉపయోగం**: గొంతు ఇన్ఫెక్షన్, దగ్గు, బ్రాంకైటిస్ వంటి బాక్టీరియల్ ఇన్ఫెక్షన్లను తగ్గిస్తుంది.\n\n"
            "**జాగ్రత్తలు**: 3 రోజుల కోర్సును పూర్తిగా వాడాలి, మధ్యలో ఆపకూడదు."
        ),
        "ml": (
            "### 💊 മരുന്ന് വിവരം: അസിത്രോമൈസിൻ (Azee 500)\n\n"
            "**ഉപയോഗം**: തൊണ്ടയിലെ അണുബാധ, ന്യൂമോണിയ എന്നിവയ്ക്കുള്ള ആന്റിബയോട്ടിക്.\n\n"
            "**ശ്രദ്ധിക്കുക**: 3 ദിവസത്തെ കോഴ്സ് പൂർത്തിയാക്കുക."
        )
    },

    "med_cetirizine": {
        "en": (
            "### 💊 Medication Guide: Cetirizine (Alerid / Okacet / Cetzine)\n\n"
            "**Category & Purpose**: Second-generation Antihistamine. Relieves allergy symptoms: sneezing, runny nose, watery itchy eyes, skin rashes, itching, and hives (urticaria).\n\n"
            "**Standard Adult Dosage**: 10mg once daily, preferably in the evening before bed.\n\n"
            "**Important Precautions**:\n"
            "- May cause mild drowsiness; avoid driving or operating machinery after taking.\n"
            "- Avoid alcohol while taking Cetirizine.\n"
            "- Safe for short-term and seasonal allergy use.\n\n"
            "*MedAgent AI provides clinical guidance.*"
        ),
        "kn": (
            "### 💊 ಔಷಧಿ ಮಾಹಿತಿ: ಸೆಟ್ರಿಜಿನ್ (ಅಲೆರಿಡ್ / ಒಕಾಸೆಟ್)\n\n"
            "**ವರ್ಗ ಮತ್ತು ಉಪಯೋಗ**: ಅಲರ್ಜಿ ನಿವಾರಕ (Antihistamine). ಸೀನು, ಮೂಗು ಸೋರುವುದು, ಕಣ್ಣು ತುರಿಕೆ, ಮೈ ತುರಿಕೆ ಮತ್ತು ಅಲರ್ಜಿ ದದ್ದುಗಳನ್ನು ನಿವಾರಿಸುತ್ತದೆ.\n\n"
            "**ಸಾಮಾನ್ಯ ಪ್ರಮಾಣ**: ದಿನಕ್ಕೆ 1 ಮಾತ್ರೆ (10mg), ರಾತ್ರಿ ಮಲಗುವ ಮುನ್ನ ಸೇವಿಸುವುದು ಉತ್ತಮ.\n\n"
            "**ಮುಖ್ಯ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು**:\n"
            "- ಸ್ವಲ್ಪ ತೂಕಡಿಕೆ / ನಿದ್ರೆ ಬರಬಹುದು, ವಾಹನ ಚಾಲನೆ ಮಾಡುವಾಗ ಎಚ್ಚರವಿರಲಿ.\n"
            "- ಮದ್ಯಪಾನದೊಂದಿಗೆ ಸೇವಿಸಬೇಡಿ.\n\n"
            "*ಮೆಡ್‌ಏಜೆಂಟ್ AI: ಅಲರ್ಜಿ ಮುನ್ನೆಚ್ಚರಿಕೆ ಪಾಲಿಸಿ.*"
        ),
        "hi": (
            "### 💊 दवा जानकारी: सिट्रिजिन (एलेरिड / ओकासेट)\n\n"
            "**श्रेणी और उपयोग**: एंटी-एलर्जी दवा। छींक आना, बहती नाक, आंखों में खुजली, त्वचा पर खुजली और पित्ती (एलर्जी) में उपयोगी।\n\n"
            "**खुराक**: 10mg की एक गोली दिन में एक बार, रात को सोते समय।\n\n"
            "**सावधानियां**: इससे हल्की नींद आ सकती है, इसलिए गाड़ी चलाने से बचें।\n\n"
            "*डॉक्टर की सलाह से उपयोग करें।*"
        ),
        "ta": (
            "### 💊 மருந்து தகவல்: செட்டிரிசின் (ஒகாசெட்)\n\n"
            "**பயன்பாடு**: தும்மல், மூக்கு ஒழுகுதல் மற்றும் தோல் அலர்ஜியைக் குணப்படுத்துகிறது.\n\n"
            "**முக்கிய குறிப்பு**: லேசான தூக்கம் வரலாம், இரவில் சாப்பிடுவது நல்லது."
        ),
        "te": (
            "### 💊 మందుల సమాచారం: సెటిరిజైన్ (ఒకాసెట్)\n\n"
            "**ఉపయోగం**: అలర్జీ, తుమ్ములు, జలుబు మరియు దురదలను తగ్గిస్తుంది.\n\n"
            "**జాగ్రత్తలు**: మగతగా అనిపించవచ్చు, రాత్రి పూట వేసుకోవడం మంచిది."
        ),
        "ml": (
            "### 💊 മരുന്ന് വിവരം: സെറ്റിറൈസിൻ\n\n"
            "**ഉപയോഗം**: അലർജി, തുമ്മൽ, ചൊറിച്ചിൽ എന്നിവ ശമിപ്പിക്കുന്നു.\n\n"
            "**ശ്രദ്ധിക്കുക**: ഉറക്കം തോന്നാം, രാത്രിയിൽ കഴിക്കുക."
        )
    },

    "cond_cold_flu": {
        "en": (
            "### 🩺 Clinical Overview: Common Cold & Cough\n\n"
            "**Overview**: Viral upper respiratory infection causing nasal congestion, sneezing, throat irritation, and productive or dry cough.\n\n"
            "**Key Home Remedies & Care**:\n"
            "- Steam inhalation 2-3 times daily with plain water or eucalyptus drops.\n"
            "- Drink warm water, ginger-tulsi tea, or warm turmeric milk.\n"
            "- Gargle with warm salt water for sore throat 3 times daily.\n"
            "- Take Paracetamol for fever/headache and Cetirizine for runny nose/sneezing.\n\n"
            "**⚠️ When to Consult a Doctor**:\n"
            "- High fever lasting more than 3 days.\n"
            "- Difficulty breathing, chest pain, or coughing up blood.\n"
            "- Symptoms persisting past 10 days without improvement.\n\n"
            "*MedAgent AI provides clinical guidance.*"
        ),
        "kn": (
            "### 🩺 ರೋಗದ ವಿವರ: ಶೀತ, ನೆಗಡಿ ಮತ್ತು ಕೆಮ್ಮು (Cold & Cough)\n\n"
            "**ವಿವರಣೆ**: ವೈರಲ್ ಸೋಂಕಿನಿಂದ ಬರುವ ಸಾಮಾನ್ಯ ಶ್ವಾಸಕೋಶದ ಮೇಲ್ಭಾಗದ ಸೋಂಕು. ಸೀನು, ಮೂಗು ಕಟ್ಟುವುದು, ಗಂಟಲು ನೋವು ಮತ್ತು ಕೆಮ್ಮು ಉಂಟುಮಾಡುತ್ತದೆ.\n\n"
            "**ಮನೆಮದ್ದು ಮತ್ತು ಸ್ವಯಂ ಆರೈಕೆ**:\n"
            "- ಬಿಸಿ ನೀರಿನ ಹಬೆ (Steam) ದಿನಕ್ಕೆ 2-3 ಬಾರಿ ತೆಗೆದುಕೊಳ್ಳಿ.\n"
            "- ಬಿಸಿ ನೀರು, ಶುಂಠಿ-ತುಳಸಿ ಕಷಾಯ ಅಥವಾ ಅರಿಶಿನ ಹಾಲು ಕುಡಿಯಿರಿ.\n"
            "- ಗಂಟಲು ನೋವಿಗೆ ಉಗುರುಬೆಚ್ಚಗಿನ ಉಪ್ಪು ನೀರಿನಿಂದ ಮುಕ್ಕಳಿಸಿ (Gargle).\n"
            "- ಜ್ವರಕ್ಕೆ ಪ್ಯಾರಾಸಿಟಮಾಲ್ ಮತ್ತು ಸೀನುವಿಕೆಗೆ ಸೆಟ್ರಿಜಿನ್ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.\n\n"
            "**⚠️ ವೈದ್ಯರನ್ನು ಕಾಣಬೇಕಾದ ಸಂದರ್ಭ**:\n"
            "- ಉಸಿರಾಟದ ತೊಂದರೆ ಅಥವಾ ಎದೆನೋವು ಕಾಣಿಸಿಕೊಂಡರೆ.\n"
            "- ಕೆಮ್ಮು 2 ವಾರಕ್ಕಿಂತ ಹೆಚ್ಚು ಮುಂದುವರಿದರೆ ಅಥವಾ ರಕ್ತ ಬಂದರೆ.\n\n"
            "*ಮೆಡ್‌ಏಜೆಂಟ್ AI: ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ.*"
        ),
        "hi": (
            "### 🩺 बीमारी की जानकारी: सर्दी, जुकाम और खांसी (Cold & Cough)\n\n"
            "**विवरण**: यह एक सामान्य वायरल इन्फेक्शन है जिससे नाक बहना, गले में खराश और खांसी होती है।\n\n"
            "**घरेलू देखभाल और उपचार**:\n"
            "- दिन में 2-3 बार गर्म पानी की भाप (Steam) लें।\n"
            "- गुनगुने पानी में नमक डालकर गरारे (Gargle) करें।\n"
            "- अदरक, तुलसी की चाय या हल्दी वाला दूध पिएं।\n"
            "- बुखार के लिए पैरासिटामोल और बहती नाक के लिए सिट्रिजिन लें।\n\n"
            "**⚠️ डॉक्टर को कब दिखाएं**: सांस लेने में दिक्कत, सीने में दर्द या 10 दिन से अधिक खांसी रहने पर डॉक्टर से जांच कराएं।\n\n"
            "*मेडएजेंट AI सामान्य स्वास्थ्य जानकारी प्रदान करता है।*"
        ),
        "ta": (
            "### 🩺 நோய் விவரம்: சளி மற்றும் இருமல் (Cold & Cough)\n\n"
            "**வீட்டு வைத்தியம்**:\n"
            "- வெந்நீரில் ஆவி பிடிக்கவும்.\n"
            "- உப்பு நீரில் வாய் கொப்பளிக்கவும்.\n"
            "- சுக்கு காபி அல்லது துளசி கஷாயம் பருகவும்.\n\n"
            "**எச்சரிக்கை**: மூச்சுத்திணறல் அல்லது 10 நாட்களுக்கு மேல் இருமல் நீடித்தால் மருத்துவரை அணுகவும்."
        ),
        "te": (
            "### 🩺 వ్యాధి వివరాలు: జలుబు మరియు దగ్గు (Cold & Cough)\n\n"
            "**గృహ చిట్కాలు**:\n"
            "- రోజుకు రెండుసార్లు ఆవిరి పట్టాలి.\n"
            "- గోరువెచ్చని ఉప్పు నీటితో పుక్కిలించాలి.\n"
            "- అల్లం టీ, పసుపు పాలు తాగాలి.\n\n"
            "**హెచ్చరిక**: శ్వాస తీసుకోవడంలో ఇబ్బంది ఉంటే వెంటనే డాక్టర్‌ను కలవాలి."
        ),
        "ml": (
            "### 🩺 രോഗവിവരം: ജലദോഷവും ചുമയും\n\n"
            "**പരിചരണം**:\n"
            "- ചൂടുവെള്ളത്തിൽ ആവി പിടിക്കുക.\n"
            "- ഉപ്പുവെള്ളം കൊണ്ട് തൊണ്ട കഴുകുക.\n"
            "- ചുക്കുകാപ്പി കുടിക്കുക.\n\n"
            "**മുന്നറിയിപ്പ്**: ശ്വാസംമുട്ടൽ ഉണ്ടെങ്കിൽ ഉടൻ ഡോക്ടറെ കാണുക."
        )
    },

    "cond_gerd": {
        "en": (
            "### 🩺 Clinical Overview: Acidity & Acid Reflux (GERD)\n\n"
            "**Overview**: Stomach acid flows back into the esophagus, causing heartburn, chest burning, sour burps, and stomach fullness.\n\n"
            "**Effective Management & Lifestyle Tips**:\n"
            "- Take Pantoprazole 40mg or Omeprazole 20mg once daily in morning on empty stomach.\n"
            "- Avoid spicy, fried foods, carbonated drinks, caffeine, and late-night heavy meals.\n"
            "- Do NOT lie down immediately after eating — wait at least 2 hours.\n"
            "- Elevate the head of your bed by 6 inches.\n"
            "- Drink cold milk or coconut water for instant soothing relief.\n\n"
            "**⚠️ Red Flags**: Difficulty swallowing food, vomiting blood, or black stools require immediate gastroenterologist evaluation.\n\n"
            "*MedAgent AI provides clinical guidance.*"
        ),
        "kn": (
            "### 🩺 ರೋಗದ ವಿವರ: ಅಸಿಡಿಟಿ ಮತ್ತು ಎದೆಯುರಿ (GERD / Acidity)\n\n"
            "**ವಿವರಣೆ**: ಹೊಟ್ಟೆಯಲ್ಲಿನ ಆಮ್ಲ (ಆಸಿಡ್) ಗಂಟಲಿನ ಕಡೆಗೆ ಬರುವುದರಿಂದ ಎದೆಯುರಿ, ಹುಳಿತೇಗು ಮತ್ತು ಹೊಟ್ಟೆ ಉಬ್ಬರ ಉಂಟಾಗುತ್ತದೆ.\n\n"
            "**ಮನೆಮದ್ದು ಮತ್ತು ಪರಿಹಾರಗಳು**:\n"
            "- ಬೆಳಗ್ಗೆ ಖಾಲಿ ಹೊಟ್ಟೆಯಲ್ಲಿ ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್ 40mg ಅಥವಾ ಒಮೆಜ್ ಮಾತ್ರೆ ಸೇವಿಸಿ.\n"
            "- ಅತಿಯಾದ ಖಾರ, ಎಣ್ಣೆ, ಹುಳಿ ಪದಾರ್ಥಗಳು ಮತ್ತು ಕಾಫಿ-ಟೀ ಕಡಿಮೆ ಮಾಡಿ.\n"
            "- ಊಟವಾದ ತಕ್ಷಣ ಮಲಗಬೇಡಿ, ಕನಿಷ್ಠ 2 ಗಂಟೆಗಳ ನಂತರ ಮಲಗಿ.\n"
            "- ತಣ್ಣನೆಯ ಹಾಲು ಅಥವಾ ಎಳನೀರು ಕುಡಿಯುವುದರಿಂದ ತಕ್ಷಣ ಎದೆಯುರಿ ಶಮನವಾಗುತ್ತದೆ.\n\n"
            "**⚠️ ಎಚ್ಚರಿಕೆ**: ಆಹಾರ ನುಂಗಲು ಕಷ್ಟವಾಗುವುದು ಅಥವಾ ಕಪ್ಪು ಮಲ ಹೋದರೆ ವೈದ್ಯರನ್ನು ತಕ್ಷಣ ಸಂಪರ್ಕಿಸಿ.\n\n"
            "*ಮೆಡ್‌ಏಜೆಂಟ್ AI: ಆರೋಗ್ಯಕರ ಆಹಾರ ಕ್ರಮ ಪಾಲಿಸಿ.*"
        ),
        "hi": (
            "### 🩺 बीमारी की जानकारी: एसिडिटी और सीने में जलन (GERD / Acidity)\n\n"
            "**विवरण**: पेट का एसिड भोजन नली में वापस आने से सीने में तेज जलन, खट्टी डकारें और पेट में भारीपन होता है।\n\n"
            "**उपाय और सावधानियां**:\n"
            "- सुबह खाली पेट पैंटोप्राजोल 40mg या ओमेप्राजोल लें।\n"
            "- ज्यादा तीखा, तला-भुना खाना, चाय-कॉफी और कोल्ड ड्रिंक्स बंद करें।\n"
            "- खाना खाने के तुरंत बाद न लेटें, कम से कम 2 घंटे बाद सोएं।\n"
            "- ठंडा दूध या नारियल पानी पीने से तुरंत आराम मिलता है।\n\n"
            "**⚠️ चेतावनी**: खाना निगलने में दर्द या उल्टी में खून आने पर तुरंत डॉक्टर से मिलें।\n\n"
            "*नियमित दिनचर्या अपनाएं।*"
        ),
        "ta": (
            "### 🩺 நோய் விவரம்: அசிடிட்டி மற்றும் நெஞ்செரிச்சல்\n\n"
            "**குணப்படுத்தும் வழிகள்**:\n"
            "- காலையில் வெறும் வயிற்றில் பான் 40 மாத்திரை சாப்பிடலாம்.\n"
            "- காரம், எண்ணெய் உணவுகளைத் தவிர்க்கவும்.\n"
            "- சாப்பிட்ட உடனே படுக்க வேண்டாம்.\n"
            "- குளிர்ந்த பால் அல்லது இளநீர் பருகவும்."
        ),
        "te": (
            "### 🩺 వ్యాధి వివరాలు: ఎసిడిటీ మరియు కడుపులో మంట\n\n"
            "**చిట్కాలు**:\n"
            "- ఉదయం ఖాళీ కడుపుతో పాన్ 40 టాబ్లెట్ వేసుకోవచ్చు.\n"
            "- కారం, నూనె పదార్థాలు తగ్గించాలి.\n"
            "- తిన్న వెంటనే పడుకోకూడదు, కనీసం 2 గంటల సమయం ఇవ్వాలి.\n"
            "- చల్లని పాలు లేదా కొబ్బరి నీళ్లు తాగితే వెంటనే ఉపశమనం లభిస్తుంది."
        ),
        "ml": (
            "### 🩺 രോഗവിവരം: അസിഡിറ്റിയും നെഞ്ചെരിച്ചിലും\n\n"
            "**പരിഹാരങ്ങൾ**:\n"
            "- രാവിലെ വെറുംവയറ്റിൽ പാൻ 40 ഗുളിക കഴിക്കാം.\n"
            "- എരിവും എണ്ണയും ഉള്ള ഭക്ഷണങ്ങൾ ഒഴിവാക്കുക.\n"
            "- ഭക്ഷണം കഴിഞ്ഞയുടൻ കിടക്കരുത്.\n"
            "- തണുത്ത പാൽ അല്ലെങ്കിൽ കരിക്കിൻ വെള്ളം കുടിക്കുക."
        )
    }
}

target_file = r"C:\Users\PRAJWAL D L\.gemini\antigravity\scratch\medagent-ai\backend\app\services\multilingual_medical_data.py"

with open(target_file, "r", encoding="utf-8") as f:
    content = f.read()

# Append new entries to CLINICAL_KNOWLEDGE_BASE
injection = ""
for k, v in new_entries.items():
    injection += f'    "{k}": {{\n'
    for lang, text in v.items():
        # Escape quotes
        escaped_text = text.replace('"', '\\"')
        injection += f'        "{lang}": (\n            "{escaped_text}\\n"\n        ),\n'
    injection += "    },\n"

# Replace before closing brace of CLINICAL_KNOWLEDGE_BASE
idx = content.find("CLINICAL_KNOWLEDGE_BASE = {")
closing_idx = content.find("\n}", idx)

updated_content = content[:closing_idx] + ",\n" + injection + content[closing_idx:]

with open(target_file, "w", encoding="utf-8") as f:
    f.write(updated_content)

print(f"Successfully added {len(new_entries)} rich multilingual entries!")
