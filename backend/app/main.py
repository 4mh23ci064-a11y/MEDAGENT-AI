import os, sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
from dotenv import load_dotenv
load_dotenv()
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from .core.config import settings
from .api import chat, voice, rag, triage, reports, medications, summary, analytics, patient, locations, auth

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="infiHeal AI - Real-time AI Healthcare Assistant API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json"
)

# CORS middleware (explicit origins when credentials are enabled)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers_middleware(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), geolocation=(self), microphone=(self)"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://maps.googleapis.com https://accounts.google.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; "
        "font-src 'self' https://fonts.gstatic.com data:; "
        "img-src 'self' data: blob: https://*.openstreetmap.org https://*.googleapis.com https://*.gstatic.com https://*.googleusercontent.com; "
        "frame-src 'self' https://accounts.google.com; "
        "connect-src 'self' ws: wss: https://accounts.google.com https://oauth2.googleapis.com https://maps.googleapis.com https://places.googleapis.com https://nominatim.openstreetmap.org https://overpass-api.de https://photon.komoot.io https://api.fda.gov https://rxnav.nlm.nih.gov;"
    )
    if request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

# Include API routers
app.include_router(chat.router, prefix="/api/chat", tags=["Chat"])
app.include_router(voice.router, prefix="/api/voice", tags=["Voice Agent"])
app.include_router(locations.router, prefix="/api/locations", tags=["Healthcare Locations & Google Maps"])
app.include_router(rag.router, prefix="/api/rag", tags=["Medical RAG"])
app.include_router(triage.router, prefix="/api/triage", tags=["Symptom Triage"])
app.include_router(reports.router, prefix="/api/reports", tags=["Report Analyzer"])
app.include_router(medications.router, prefix="/api/medications", tags=["Medications"])
app.include_router(summary.router, prefix="/api/summary", tags=["Doctor Handoff Summary"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Admin Analytics"])
app.include_router(patient.router, prefix="/api/patient", tags=["Patient Profile"])
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication & User Profile"])

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Ensure backend NEVER returns plain-text/HTML error pages to JSON API clients
    print(f"[Unhandled Error] {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again."},
    )


@app.get("/ping")
async def ping():
    return {"ping": "pong"}

@app.get("/api/health")
async def health_check():
    from .services.auth_service import auth_service
    db_mode = "postgres_configured" if settings.DATABASE_URL else ("sqlite_ephemeral_tmp" if auth_service.is_ephemeral else "sqlite_local")
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "ai_engine": "operational",
        "voice_stream": "ready",
        "database_mode": db_mode,
        "gemini_configured": bool(settings.GEMINI_API_KEY or os.getenv("GOOGLE_API_KEY")),
    }

# ── Serve Built Frontend SPA ──────────────────────────────────────────────────
DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist"))

if os.path.exists(DIST_DIR):
    assets_dir = os.path.join(DIST_DIR, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Do not catch /api routes
        if full_path.startswith("api"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target_file = os.path.join(DIST_DIR, full_path)
        if full_path and os.path.isfile(target_file):
            return FileResponse(target_file)
        return FileResponse(os.path.join(DIST_DIR, "index.html"))
