import os, sys
# Ensure project root is in PYTHONPATH
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), 'backend')))

from backend.app.core.config import settings
from backend.app.services.maps_service import maps_service

print('GEMINI_API_KEY loaded:', bool(settings.GEMINI_API_KEY))
print('GEMINI_API_KEY length:', len(settings.GEMINI_API_KEY))
print('OPENAI_API_KEY loaded:', bool(settings.OPENAI_API_KEY))
print('GOOGLE_MAPS_API_KEY loaded:', bool(maps_service.is_api_configured()))
print('GOOGLE_MAPS_API_KEY length:', len(maps_service.api_key) if maps_service.api_key else 0)
