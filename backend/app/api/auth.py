import os
import secrets
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Header, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from ..services.auth_service import AVATAR_DIR, auth_service

router = APIRouter()


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    mobile_number: Optional[str] = ""
    password: str
    confirm_password: str
    date_of_birth: Optional[str] = ""
    gender: Optional[str] = ""
    terms_accepted: bool = False


class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: bool = False


class UpdateProfileRequest(BaseModel):
    full_name: str
    mobile_number: Optional[str] = ""
    date_of_birth: Optional[str] = ""
    gender: Optional[str] = ""


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
    confirm_password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str
    confirm_password: str


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


async def get_current_user(authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    payload = auth_service.verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Session expired or invalid. Please log in again.")
    user = auth_service.get_user_by_id(int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=401, detail="User account not found.")
    return user


async def get_optional_user(authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    if not token:
        return None
    payload = auth_service.verify_token(token)
    if not payload:
        return None
    return auth_service.get_user_by_id(int(payload["sub"]))


async def require_admin(request: Request, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        client_ip = request.client.host if request.client else "local"
        auth_service.log_audit_event(
            actor_user_id=current_user.get("id"),
            actor_email=current_user.get("email", ""),
            action="unauthorized_admin_access",
            target=str(request.url.path),
            status="denied",
            details="Non-admin user attempted to access admin endpoint",
            ip_address=client_ip,
        )
        raise HTTPException(status_code=403, detail="Administrator access required.")
    return current_user


async def require_regular_user(request: Request, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "user":
        client_ip = request.client.host if request.client else "local"
        auth_service.log_audit_event(
            actor_user_id=current_user.get("id"),
            actor_email=current_user.get("email", ""),
            action="admin_user_route_blocked",
            target=str(request.url.path),
            status="denied",
            details="Admin session blocked from user-only endpoint",
            ip_address=client_ip,
        )
        raise HTTPException(status_code=403, detail="User account required. Administrator sessions cannot access user-only endpoints.")
    return current_user


@router.post("/register")
async def register(req: RegisterRequest):
    user, err = auth_service.register_user(
        full_name=req.full_name,
        email=req.email,
        password=req.password,
        confirm_password=req.confirm_password,
        terms_accepted=req.terms_accepted,
        mobile_number=req.mobile_number,
        date_of_birth=req.date_of_birth,
        gender=req.gender,
    )
    if err:
        status_code = 409 if "already exists" in err.lower() else 400
        raise HTTPException(status_code=status_code, detail=err)
    token, exp = auth_service.create_token(user["id"], user["email"], remember_me=False)
    auth_service.log_audit_event(user["id"], user["email"], "register", "user_account", "success")
    return {
        "status": "success",
        "message": "Account created successfully.",
        "access_token": token,
        "token_type": "bearer",
        "expires_at": exp,
        "user": user,
    }


@router.post("/login")
async def login(req: LoginRequest, request: Request):
    client_ip = request.client.host if request.client else "local"
    auth_res, err, code = auth_service.authenticate_user(
        email=req.email,
        password=req.password,
        client_ip=client_ip,
        remember_me=req.remember_me,
    )
    if err:
        auth_service.log_audit_event(None, req.email, "login", "user_session", "failed", f"code={code}", client_ip)
        raise HTTPException(status_code=code, detail=err)
    u = auth_res.get("user") or {}
    auth_service.log_audit_event(u.get("id"), u.get("email", req.email), "login", "user_session", "success", f"role={u.get('role', 'user')}", client_ip)
    return auth_res


@router.post("/logout")
async def logout(request: Request, authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    if token:
        payload = auth_service.verify_token(token)
        auth_service.revoke_token(token)
        if payload:
            client_ip = request.client.host if request.client else "local"
            act = "admin_logout" if payload.get("role") == "admin" else "logout"
            auth_service.log_audit_event(payload.get("sub"), payload.get("email", ""), act, "session", "success", "", client_ip)
    return {"status": "success", "message": "Logged out securely."}


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@router.put("/profile")
async def update_profile(req: UpdateProfileRequest, current_user: dict = Depends(get_current_user)):
    updated, err = auth_service.update_user_profile(
        user_id=current_user["id"],
        full_name=req.full_name,
        mobile_number=req.mobile_number,
        date_of_birth=req.date_of_birth,
        gender=req.gender,
    )
    if err:
        raise HTTPException(status_code=400, detail=err)
    return {"status": "success", "message": "Profile updated successfully.", "user": updated}


@router.post("/avatar")
async def upload_avatar(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    content = await file.read()
    if not content or len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Profile picture must be under 2 MB.")

    # Validate image magic bytes (PNG, JPEG, WEBP)
    ext = None
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        ext = "png"
    elif content.startswith(b"\xff\xd8\xff"):
        ext = "jpg"
    elif content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        ext = "webp"
    else:
        raise HTTPException(status_code=400, detail="Only PNG, JPEG, or WEBP images are allowed.")

    filename = f"user_{current_user['id']}_{secrets.token_hex(6)}.{ext}"
    filepath = os.path.join(AVATAR_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(content)

    avatar_url = f"/api/auth/avatar/{filename}"
    updated = auth_service.update_avatar(current_user["id"], avatar_url)
    return {"status": "success", "avatar_url": avatar_url, "user": updated}


@router.delete("/avatar")
async def remove_avatar(current_user: dict = Depends(get_current_user)):
    old_url = current_user.get("avatar_url") or ""
    if old_url.startswith("/api/auth/avatar/"):
        old_name = os.path.basename(old_url)
        old_path = os.path.join(AVATAR_DIR, old_name)
        if os.path.isfile(old_path):
            try:
                os.remove(old_path)
            except Exception:
                pass
    updated = auth_service.update_avatar(current_user["id"], "")
    return {"status": "success", "message": "Profile picture removed.", "user": updated}


@router.get("/avatar/{filename}")
async def get_avatar(filename: str):
    safe_name = os.path.basename(filename)
    if safe_name != filename or ".." in safe_name:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    filepath = os.path.join(AVATAR_DIR, safe_name)
    if not os.path.isfile(filepath):
        raise HTTPException(status_code=404, detail="Avatar not found.")
    return FileResponse(filepath)


@router.post("/change-password")
async def change_password(req: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    err = auth_service.change_password(
        user_id=current_user["id"],
        current_password=req.current_password,
        new_password=req.new_password,
        confirm_password=req.confirm_password,
    )
    if err:
        raise HTTPException(status_code=400, detail=err)
    return {"status": "success", "message": "Password changed successfully."}


@router.post("/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    msg, dev_code = auth_service.request_password_reset(req.email)
    res = {"status": "success", "message": msg}
    if dev_code:
        res["dev_verification_code"] = dev_code
    return res


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest):
    err = auth_service.reset_password_with_code(
        email=req.email,
        code=req.code,
        new_password=req.new_password,
        confirm_password=req.confirm_password,
    )
    if err:
        raise HTTPException(status_code=400, detail=err)
    return {"status": "success", "message": "Password reset successfully. You can now log in."}


@router.get("/triage-history")
async def get_user_triage_history(current_user: dict = Depends(require_regular_user)):
    history = auth_service.get_triage_history(current_user["id"])
    return {"user_id": current_user["id"], "history": history}


@router.get("/report-history")
async def get_user_report_history(current_user: dict = Depends(require_regular_user)):
    history = auth_service.get_report_history_for_user(current_user["id"])
    return {"user_id": current_user["id"], "history": history}


@router.get("/saved-places")
async def get_saved_places(current_user: dict = Depends(require_regular_user)):
    places = auth_service.get_saved_places_for_user(current_user["id"])
    return {"user_id": current_user["id"], "places": places}


@router.post("/saved-places")
async def save_place(place: dict, current_user: dict = Depends(require_regular_user)):
    if not place or not place.get("id") or not place.get("name"):
        raise HTTPException(status_code=400, detail="Valid place id and name are required.")
    auth_service.save_place_for_user(current_user["id"], place)
    return {"status": "success", "message": f"Saved '{place.get('name')}' to your profile."}


@router.delete("/saved-places/{place_id}")
async def remove_saved_place(place_id: str, current_user: dict = Depends(require_regular_user)):
    auth_service.remove_saved_place_for_user(current_user["id"], place_id)
    return {"status": "success", "message": "Removed from saved places."}


@router.get("/google/config")
async def get_google_oauth_config():
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    return {"enabled": bool(client_id), "client_id": client_id if client_id else None}


class AdminRegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str
    confirm_password: str
    setup_token: Optional[str] = ""


@router.get("/admin/setup-status")
async def admin_setup_status():
    return {
        "admin_exists": auth_service.admin_exists(),
        "requires_setup_token": bool(os.getenv("ADMIN_SETUP_TOKEN", "").strip()),
    }


@router.post("/admin/register")
async def register_initial_admin(req: AdminRegisterRequest, request: Request):
    client_ip = request.client.host if request.client else "local"
    user, err, code = auth_service.register_initial_admin(
        full_name=req.full_name,
        email=req.email,
        password=req.password,
        confirm_password=req.confirm_password,
        setup_token=req.setup_token or "",
        client_ip=client_ip,
    )
    if err:
        raise HTTPException(status_code=code, detail=err)
    return {
        "status": "success",
        "message": "Administrator account created successfully. Please sign in.",
        "user": user,
    }


@router.post("/admin/create")
async def create_additional_admin(req: AdminRegisterRequest, request: Request, admin_user: dict = Depends(require_admin)):
    user, err = auth_service.register_user(
        full_name=req.full_name,
        email=req.email,
        password=req.password,
        confirm_password=req.confirm_password,
        terms_accepted=True,
    )
    if err or not user:
        raise HTTPException(status_code=400, detail=err or "Failed to create admin user.")
    auth_service.set_user_role(user["email"], "admin")
    updated = auth_service.get_user_by_id(user["id"])
    client_ip = request.client.host if request.client else "local"
    auth_service.log_audit_event(admin_user.get("id"), admin_user.get("email", ""), "admin_create", user["email"], "success", "Provisioned by admin", client_ip)
    return {"status": "success", "user": updated}


class GoogleAuthRequest(BaseModel):
    id_token: str
    remember_me: bool = True


@router.post("/google")
async def google_sign_in(req: GoogleAuthRequest):
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on the server (set GOOGLE_CLIENT_ID in backend .env).",
        )
    if not req.id_token or len(req.id_token) < 20:
        raise HTTPException(status_code=400, detail="Invalid Google ID token.")

    try:
        import json
        import urllib.parse
        import urllib.request

        url = f"https://oauth2.googleapis.com/tokeninfo?id_token={urllib.parse.quote(req.id_token)}"
        with urllib.request.urlopen(url, timeout=6.0) as resp:
            info = json.loads(resp.read().decode())

        if info.get("aud") != client_id:
            raise HTTPException(status_code=401, detail="Google token audience mismatch.")
        if str(info.get("email_verified", "")).lower() != "true":
            raise HTTPException(status_code=401, detail="Google email is not verified.")

        email = info.get("email", "")
        name = info.get("name") or email.split("@")[0]
        picture = info.get("picture") or ""
        user = auth_service.get_or_create_google_user(email=email, full_name=name, avatar_url=picture)
        token, exp = auth_service.create_token(user["id"], user["email"], remember_me=req.remember_me)
        return {
            "status": "success",
            "access_token": token,
            "token_type": "bearer",
            "expires_at": exp,
            "user": user,
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Google Sign-In verification failed.")
