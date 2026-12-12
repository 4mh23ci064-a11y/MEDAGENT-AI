import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import tempfile


DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

class _PostgresCompatConnection:
    """Small SQLite-compatible adapter for the existing auth service SQL.

    Uses psycopg 3 with dictionary rows. It intentionally implements only the
    connection methods used by AuthService, keeping the API layer unchanged.
    """

    def __init__(self, dsn: str):
        try:
            import psycopg
            from psycopg.rows import dict_row
            from psycopg.types.json import set_json_loads
        except ImportError as exc:
            raise RuntimeError("PostgreSQL support requires psycopg[binary].") from exc

        self._conn = psycopg.connect(
            dsn,
            row_factory=dict_row,
            sslmode="require",
            prepare_threshold=None,
        )
        set_json_loads(
            lambda value: value.decode("utf-8") if isinstance(value, bytes) else value,
            self._conn,
        )

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        try:
            if exc_type is not None:
                self._conn.rollback()
            else:
                self._conn.commit()
        finally:
            self._conn.close()
        return False

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    @staticmethod
    def _translate_sql(sql: str) -> str:
        statement = sql.strip().rstrip(";")
        upper = statement.upper()

        if upper.startswith("INSERT OR IGNORE INTO "):
            statement = statement.replace("INSERT OR IGNORE INTO", "INSERT INTO", 1)
            statement += " ON CONFLICT DO NOTHING"
        elif upper.startswith("INSERT OR REPLACE INTO "):
            statement = statement.replace("INSERT OR REPLACE INTO", "INSERT INTO", 1)
            normalized = statement.lower()
            if "into password_resets" in normalized:
                statement += (
                    " ON CONFLICT (email) DO UPDATE SET "
                    "code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at"
                )
            elif "into patient_profiles" in normalized:
                statement += (
                    " ON CONFLICT (user_id) DO UPDATE SET "
                    "profile_json = EXCLUDED.profile_json, updated_at = EXCLUDED.updated_at"
                )
            elif "into saved_places" in normalized:
                statement += (
                    " ON CONFLICT (user_id, place_id) DO UPDATE SET "
                    "place_type = EXCLUDED.place_type, name = EXCLUDED.name, "
                    "address = EXCLUDED.address, phone = EXCLUDED.phone, "
                    "place_json = EXCLUDED.place_json, created_at = EXCLUDED.created_at"
                )
            else:
                raise RuntimeError("Unmapped SQLite replace statement in PostgreSQL adapter.")

        statement = statement.replace("?", "%s")
        json_parameter_positions = {
            "patient_profiles": ("profile_json", 2),
            "triage_history": ("result_json", 7),
            "doctor_handoffs": ("handoff_json", 8),
            "saved_places": ("place_json", 7),
            "analytics_events": ("metadata_json", 7),
        }
        lower = statement.lower()
        for table, (column, position) in json_parameter_positions.items():
            if lower.startswith("insert into " + table) and column in lower:
                values_index = lower.find(" values ")
                if values_index >= 0:
                    prefix, values = statement[:values_index], statement[values_index:]
                    matches = list(re.finditer(r"%s", values))
                    if len(matches) >= position:
                        match = matches[position - 1]
                        values = values[:match.end()] + "::jsonb" + values[match.end():]
                        statement = prefix + values
                break
        return statement

    def execute(self, sql: str, params=()):
        return self._conn.execute(self._translate_sql(sql), params or ())


_DEFAULT_DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))


def _resolve_data_dir() -> str:
    # Use persistent local data dir when writable and not in read-only serverless
    is_serverless = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
    if not is_serverless:
        try:
            os.makedirs(_DEFAULT_DATA_DIR, exist_ok=True)
            test_probe = os.path.join(_DEFAULT_DATA_DIR, ".write_test")
            with open(test_probe, "wb") as f:
                f.write(b"1")
            os.remove(test_probe)
            return _DEFAULT_DATA_DIR
        except Exception:
            pass
    tmp_dir = os.path.join(tempfile.gettempdir(), "infiheal_data")
    os.makedirs(tmp_dir, exist_ok=True)
    return tmp_dir


DATA_DIR = _resolve_data_dir()
IS_EPHEMERAL_STORAGE = DATA_DIR != _DEFAULT_DATA_DIR
DB_PATH = os.path.join(DATA_DIR, "medagent_users.db")
AVATAR_DIR = os.path.join(DATA_DIR, "avatars")
SECRET_FILE = os.path.join(DATA_DIR, ".auth_secret")

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


def _load_or_create_secret() -> bytes:
    env_secret = os.getenv("AUTH_SECRET_KEY")
    if env_secret and len(env_secret) >= 16:
        return env_secret.encode("utf-8")
    try:
        os.makedirs(os.path.dirname(SECRET_FILE), exist_ok=True)
        if os.path.exists(SECRET_FILE):
            with open(SECRET_FILE, "rb") as f:
                data = f.read().strip()
                if len(data) >= 32:
                    return data
        new_secret = secrets.token_hex(32).encode("utf-8")
        with open(SECRET_FILE, "wb") as f:
            f.write(new_secret)
        return new_secret
    except Exception:
        return secrets.token_hex(32).encode("utf-8")


AUTH_SECRET = _load_or_create_secret()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${base64.b64encode(salt).decode()}${base64.b64encode(derived).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_b64, dk_b64 = stored_hash.split("$", 2)
        if algo != "scrypt":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(dk_b64)
        derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
        return hmac.compare_digest(derived, expected)
    except Exception:
        return False


def validate_password_strength(password: str) -> Optional[str]:
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return "Password must contain at least one number."
    if not re.search(r"[^A-Za-z0-9]", password):
        return "Password must contain at least one special character."
    return None


def validate_email(email: str) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    pad = "=" * (-len(val) % 4)
    return base64.urlsafe_b64decode((val + pad).encode("ascii"))


class AuthService:
    def __init__(self):
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        os.makedirs(AVATAR_DIR, exist_ok=True)
        self._login_attempts: Dict[str, List[float]] = {}
        self.is_postgres = bool(DATABASE_URL)
        self.is_ephemeral = (not self.is_postgres) and IS_EPHEMERAL_STORAGE
        self._init_db()

    def _get_conn(self):
        if DATABASE_URL:
            return _PostgresCompatConnection(DATABASE_URL)
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self):
        if DATABASE_URL:
            required_tables = (
                "users", "revoked_tokens", "password_resets", "patient_profiles",
                "triage_history", "doctor_handoffs", "saved_places",
                "report_history", "analytics_events", "audit_logs",
            )
            with self._get_conn() as conn:
                placeholders = ", ".join(["%s"] * len(required_tables))
                rows = conn.execute(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema = 'public' AND table_name IN (" + placeholders + ")",
                    required_tables,
                ).fetchall()
                found = {row["table_name"] for row in rows}
                missing = sorted(set(required_tables) - found)
                if missing:
                    raise RuntimeError(
                        "Supabase database is missing required infiHeal AI tables: "
                        + ", ".join(missing)
                    )
            return

        # Local development continues to use SQLite when DATABASE_URL is absent.
        with self._get_conn() as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    mobile_number TEXT,
                    password_hash TEXT NOT NULL,
                    date_of_birth TEXT,
                    gender TEXT,
                    avatar_url TEXT,
                    terms_accepted INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    jti TEXT PRIMARY KEY,
                    expires_at INTEGER NOT NULL
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS password_resets (
                    email TEXT PRIMARY KEY,
                    code_hash TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS patient_profiles (
                    user_id INTEGER PRIMARY KEY,
                    profile_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS triage_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    primary_symptom TEXT NOT NULL,
                    triage_category TEXT NOT NULL,
                    urgency_level TEXT NOT NULL,
                    severity INTEGER NOT NULL,
                    duration_days INTEGER NOT NULL,
                    result_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS doctor_handoffs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    handoff_id TEXT NOT NULL UNIQUE,
                    user_id INTEGER NOT NULL,
                    doctor_name TEXT,
                    specialty TEXT,
                    facility_name TEXT,
                    chief_complaint TEXT NOT NULL,
                    status TEXT NOT NULL,
                    consent_confirmed INTEGER NOT NULL DEFAULT 1,
                    handoff_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS saved_places (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    place_id TEXT NOT NULL,
                    place_type TEXT NOT NULL,
                    name TEXT NOT NULL,
                    address TEXT,
                    phone TEXT,
                    place_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    UNIQUE(user_id, place_id),
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS report_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    filename TEXT,
                    report_type TEXT NOT NULL,
                    test_count INTEGER NOT NULL,
                    abnormal_count INTEGER NOT NULL,
                    summary TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)
            # Safe migration: add role, auth_provider, last_active_at columns if missing (preserves all existing users)
            cols = [r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()]
            if "role" not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
            if "auth_provider" not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'email'")
            if "last_active_at" not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN last_active_at TEXT")
            if "token_version" not in cols:
                conn.execute("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1")
            conn.execute("""
                CREATE TABLE IF NOT EXISTS analytics_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_type TEXT NOT NULL,
                    category TEXT NOT NULL,
                    query_term TEXT,
                    feature TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'ok',
                    latency_ms INTEGER NOT NULL DEFAULT 0,
                    metadata_json TEXT,
                    created_at TEXT NOT NULL
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS audit_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    actor_user_id INTEGER,
                    actor_email TEXT,
                    action TEXT NOT NULL,
                    target TEXT,
                    status TEXT NOT NULL DEFAULT 'success',
                    details TEXT,
                    ip_address TEXT,
                    created_at TEXT NOT NULL
                )
            """)
            conn.commit()

    def _check_rate_limit(self, key: str, max_attempts: int = 5, window_sec: int = 300) -> Tuple[bool, int]:
        now = time.time()
        attempts = [t for t in self._login_attempts.get(key, []) if now - t < window_sec]
        self._login_attempts[key] = attempts
        if len(attempts) >= max_attempts:
            retry_after = int(window_sec - (now - attempts[0]))
            return False, max(1, retry_after)
        return True, 0

    def _record_failed_attempt(self, key: str):
        now = time.time()
        self._login_attempts.setdefault(key, []).append(now)

    def _clear_attempts(self, key: str):
        self._login_attempts.pop(key, None)

    def create_token(self, user_id: int, email: str, remember_me: bool = False) -> Tuple[str, int]:
        ttl = 30 * 24 * 3600 if remember_me else 24 * 3600
        exp = int(time.time()) + ttl
        role = "user"
        token_version = 1
        with self._get_conn() as conn:
            row = conn.execute("SELECT role, token_version FROM users WHERE id = ?", (user_id,)).fetchone()
            if row:
                role = row["role"] or "user"
                token_version = int(row["token_version"] or 1)
        payload = {
            "sub": user_id,
            "email": email,
            "role": role,
            "ver": token_version,
            "jti": secrets.token_hex(12),
            "iat": int(time.time()),
            "exp": exp,
        }
        payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        sig = hmac.new(AUTH_SECRET, payload_b64.encode("ascii"), hashlib.sha256).digest()
        return f"{payload_b64}.{_b64url_encode(sig)}", exp

    def verify_token(self, token: str) -> Optional[Dict[str, Any]]:
        try:
            parts = token.strip().split(".")
            if len(parts) != 2:
                return None
            payload_b64, sig_b64 = parts
            expected_sig = hmac.new(AUTH_SECRET, payload_b64.encode("ascii"), hashlib.sha256).digest()
            if not hmac.compare_digest(_b64url_decode(sig_b64), expected_sig):
                return None
            payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
            if int(payload.get("exp", 0)) < int(time.time()):
                return None
            jti = payload.get("jti", "")
            with self._get_conn() as conn:
                row = conn.execute("SELECT 1 FROM revoked_tokens WHERE jti = ?", (jti,)).fetchone()
                if row:
                    return None
                u_row = conn.execute("SELECT role, token_version FROM users WHERE id = ?", (int(payload["sub"]),)).fetchone()
                if not u_row:
                    return None
                if "ver" in payload and int(payload["ver"]) != int(u_row["token_version"] or 1):
                    return None
                if "role" in payload and payload["role"] != (u_row["role"] or "user"):
                    return None
            return payload
        except Exception:
            return None

    def revoke_token(self, token: str):
        payload = self.verify_token(token)
        if not payload:
            return
        with self._get_conn() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
                (payload["jti"], int(payload["exp"])),
            )
            conn.commit()

    def _serialize_user(self, row: sqlite3.Row) -> Dict[str, Any]:
        keys = row.keys() if hasattr(row, "keys") else []
        role = row["role"] if "role" in keys and row["role"] else "user"
        return {
            "id": row["id"],
            "full_name": row["full_name"],
            "email": row["email"],
            "role": role,
            "mobile_number": row["mobile_number"] or "",
            "date_of_birth": row["date_of_birth"] or "",
            "gender": row["gender"] or "",
            "avatar_url": row["avatar_url"] or "",
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def register_user(
        self,
        full_name: str,
        email: str,
        password: str,
        confirm_password: str,
        terms_accepted: bool,
        mobile_number: Optional[str] = None,
        date_of_birth: Optional[str] = None,
        gender: Optional[str] = None,
    ) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
        name_clean = (full_name or "").strip()
        email_clean = (email or "").strip().lower()

        if len(name_clean) < 2:
            return None, "Full name must be at least 2 characters."
        if not validate_email(email_clean):
            return None, "Please enter a valid email address."
        if not terms_accepted:
            return None, "You must agree to the Terms and Privacy Policy."
        if password != confirm_password:
            return None, "Passwords do not match."
        pwd_err = validate_password_strength(password)
        if pwd_err:
            return None, pwd_err

        now_iso = datetime.now(timezone.utc).isoformat()
        pwd_hash = hash_password(password)

        with self._get_conn() as conn:
            existing = conn.execute("SELECT id FROM users WHERE LOWER(email) = ?", (email_clean,)).fetchone()
            if existing:
                return None, "An account with this email address already exists."

            cur = conn.execute(
                """
                INSERT INTO users (
                    full_name, email, mobile_number, password_hash,
                    date_of_birth, gender, avatar_url, terms_accepted, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?)
                RETURNING id
                """,
                (
                    name_clean,
                    email_clean,
                    (mobile_number or "").strip(),
                    pwd_hash,
                    (date_of_birth or "").strip(),
                    (gender or "").strip(),
                    1,
                    now_iso,
                    now_iso,
                ),
            )
            user_id = cur.fetchone()["id"]
            # Initialize private patient health profile for this user
            default_profile = {
                "name": name_clean,
                "age": None,
                "biological_sex": gender or "Prefer not to say",
                "allergies": [],
                "medications": [],
                "chronic_conditions": [],
                "emergency_contact": (mobile_number or "").strip() or None,
                "consent_given": True,
                "memory_enabled": True,
            }
            conn.execute(
                "INSERT INTO patient_profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?)",
                (user_id, json.dumps(default_profile), now_iso),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(row), None

    def authenticate_user(
        self,
        email: str,
        password: str,
        client_ip: str = "local",
        remember_me: bool = False,
    ) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
        email_clean = (email or "").strip().lower()
        rate_key = f"{client_ip}:{email_clean}"

        allowed, retry_after = self._check_rate_limit(rate_key)
        if not allowed:
            return None, f"Too many failed login attempts. Please try again in {retry_after} seconds.", 429

        if not validate_email(email_clean) or not password:
            self._record_failed_attempt(rate_key)
            return None, "Invalid email address or password.", 401

        with self._get_conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (email_clean,)).fetchone()
            if not row or not verify_password(password, row["password_hash"]):
                self._record_failed_attempt(rate_key)
                return None, "Invalid email address or password.", 401

        self._clear_attempts(rate_key)
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute("UPDATE users SET last_active_at = ? WHERE id = ?", (now_iso, row["id"]))
            conn.commit()
        token, exp = self.create_token(row["id"], row["email"], remember_me=remember_me)
        return {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": exp,
            "user": self._serialize_user(row),
        }, None, 200

    def get_user_by_id(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._get_conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(row) if row else None

    def update_user_profile(
        self,
        user_id: int,
        full_name: str,
        mobile_number: Optional[str] = None,
        date_of_birth: Optional[str] = None,
        gender: Optional[str] = None,
    ) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
        name_clean = (full_name or "").strip()
        if len(name_clean) < 2:
            return None, "Full name must be at least 2 characters."
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                UPDATE users
                SET full_name = ?, mobile_number = ?, date_of_birth = ?, gender = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    name_clean,
                    (mobile_number or "").strip(),
                    (date_of_birth or "").strip(),
                    (gender or "").strip(),
                    now_iso,
                    user_id,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return (self._serialize_user(row) if row else None), None

    def update_avatar(self, user_id: int, avatar_url: str) -> Optional[Dict[str, Any]]:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                "UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?",
                (avatar_url, now_iso, user_id),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(row) if row else None

    def change_password(
        self,
        user_id: int,
        current_password: str,
        new_password: str,
        confirm_password: str,
    ) -> Optional[str]:
        if new_password != confirm_password:
            return "New passwords do not match."
        pwd_err = validate_password_strength(new_password)
        if pwd_err:
            return pwd_err
        with self._get_conn() as conn:
            row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
            if not row or not verify_password(current_password, row["password_hash"]):
                return "Current password is incorrect."
            new_hash = hash_password(new_password)
            now_iso = datetime.now(timezone.utc).isoformat()
            conn.execute(
                "UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE id = ?",
                (new_hash, now_iso, user_id),
            )
            conn.commit()
        return None

    def request_password_reset(self, email: str) -> Tuple[str, Optional[str]]:
        email_clean = (email or "").strip().lower()
        with self._get_conn() as conn:
            row = conn.execute("SELECT id FROM users WHERE LOWER(email) = ?", (email_clean,)).fetchone()
            if not row:
                # Avoid user enumeration: return generic message
                return "If an account exists for this email, a verification code has been issued.", None
            code = f"{secrets.randbelow(900000) + 100000}"
            code_hash = hashlib.sha256(code.encode("utf-8")).hexdigest()
            expires_at = int(time.time()) + 900  # 15 minutes
            conn.execute(
                "INSERT OR REPLACE INTO password_resets (email, code_hash, expires_at) VALUES (?, ?, ?)",
                (email_clean, code_hash, expires_at),
            )
            conn.commit()
            # In local development without SMTP, return dev_code so user can test flow
            dev_code = code if os.getenv("ENVIRONMENT", "development") == "development" else None
            return "Verification code issued (valid for 15 minutes).", dev_code

    def reset_password_with_code(
        self,
        email: str,
        code: str,
        new_password: str,
        confirm_password: str,
    ) -> Optional[str]:
        email_clean = (email or "").strip().lower()
        if new_password != confirm_password:
            return "Passwords do not match."
        pwd_err = validate_password_strength(new_password)
        if pwd_err:
            return pwd_err
        with self._get_conn() as conn:
            reset_row = conn.execute(
                "SELECT code_hash, expires_at FROM password_resets WHERE LOWER(email) = ?",
                (email_clean,),
            ).fetchone()
            if not reset_row or int(reset_row["expires_at"]) < int(time.time()):
                return "Reset code is invalid or has expired."
            code_hash = hashlib.sha256((code or "").strip().encode("utf-8")).hexdigest()
            if not hmac.compare_digest(code_hash, reset_row["code_hash"]):
                return "Reset code is invalid or has expired."
            new_hash = hash_password(new_password)
            now_iso = datetime.now(timezone.utc).isoformat()
            conn.execute(
                "UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE LOWER(email) = ?",
                (new_hash, now_iso, email_clean),
            )
            conn.execute("DELETE FROM password_resets WHERE LOWER(email) = ?", (email_clean,))
            conn.commit()
        return None

    # ── Private Patient Health Profile (per user) ────────────────────────────
    def get_patient_profile(self, user_id: int) -> Optional[Dict[str, Any]]:
        with self._get_conn() as conn:
            row = conn.execute("SELECT profile_json FROM patient_profiles WHERE user_id = ?", (user_id,)).fetchone()
            if row:
                return json.loads(row["profile_json"])
        return None

    def save_patient_profile(self, user_id: int, profile_data: Dict[str, Any]):
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO patient_profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?)",
                (user_id, json.dumps(profile_data), now_iso),
            )
            conn.commit()

    # ── Private Symptom Triage History (per user) ────────────────────────────
    def save_triage_record(self, user_id: int, result: Dict[str, Any]):
        inp = result.get("input_summary", {})
        rep = result.get("triage_report", {})
        ass = result.get("assessment", {})
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT INTO triage_history (
                    user_id, primary_symptom, triage_category, urgency_level,
                    severity, duration_days, result_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    inp.get("primary_symptom", ""),
                    rep.get("triage_category", "Self-care"),
                    ass.get("urgency_level", "GENERAL"),
                    int(inp.get("severity", 5)),
                    int(inp.get("duration_days", 1)),
                    json.dumps(result),
                    now_iso,
                ),
            )
            conn.commit()

    def get_triage_history(self, user_id: int, limit: int = 20) -> List[Dict[str, Any]]:
        with self._get_conn() as conn:
            rows = conn.execute(
                """
                SELECT id, primary_symptom, triage_category, urgency_level, severity, duration_days, created_at
                FROM triage_history
                WHERE user_id = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Private Doctor Handoffs (per user) ───────────────────────────────────
    def save_handoff_record(
        self,
        user_id: int,
        handoff_id: str,
        doctor_name: str,
        specialty: str,
        facility_name: str,
        chief_complaint: str,
        status: str,
        handoff_data: Dict[str, Any],
    ):
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT INTO doctor_handoffs (
                    handoff_id, user_id, doctor_name, specialty, facility_name,
                    chief_complaint, status, consent_confirmed, handoff_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (
                    handoff_id,
                    user_id,
                    doctor_name or "Selected Clinician",
                    specialty or "General Medicine",
                    facility_name or "Not specified",
                    chief_complaint,
                    status,
                    json.dumps(handoff_data),
                    now_iso,
                ),
            )
            conn.commit()

    def get_handoffs_for_user(self, user_id: int, limit: int = 20) -> List[Dict[str, Any]]:
        with self._get_conn() as conn:
            rows = conn.execute(
                """
                SELECT id, handoff_id, doctor_name, specialty, facility_name,
                       chief_complaint, status, created_at
                FROM doctor_handoffs
                WHERE user_id = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    # ── Saved Hospitals & Doctors (per user) ─────────────────────────────────
    def save_place_for_user(self, user_id: int, place: Dict[str, Any]):
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO saved_places (
                    user_id, place_id, place_type, name, address, phone, place_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    str(place.get("id", "")),
                    str(place.get("type", "hospital")),
                    str(place.get("name", "Healthcare Facility")),
                    str(place.get("address", "")),
                    str(place.get("phone") or ""),
                    json.dumps(place),
                    now_iso,
                ),
            )
            conn.commit()

    def get_saved_places_for_user(self, user_id: int) -> List[Dict[str, Any]]:
        with self._get_conn() as conn:
            rows = conn.execute(
                "SELECT place_json, created_at FROM saved_places WHERE user_id = ? ORDER BY id DESC",
                (user_id,),
            ).fetchall()
            out = []
            for r in rows:
                p = json.loads(r["place_json"])
                p["saved_at"] = r["created_at"]
                out.append(p)
            return out

    def remove_saved_place_for_user(self, user_id: int, place_id: str):
        with self._get_conn() as conn:
            conn.execute("DELETE FROM saved_places WHERE user_id = ? AND place_id = ?", (user_id, place_id))
            conn.commit()

    # ── Private Medical Report History (per user) ────────────────────────────
    def save_report_record(self, user_id: int, analysis: Dict[str, Any]):
        sr = analysis.get("structured_report") or {}
        ov = sr.get("overview") or {}
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT INTO report_history (
                    user_id, filename, report_type, test_count, abnormal_count, summary, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    analysis.get("filename") or "Pasted Report",
                    ov.get("report_type", "Medical Report"),
                    int(analysis.get("test_count", 0)),
                    int(analysis.get("abnormal_count", 0)),
                    (analysis.get("summary") or "")[:300],
                    now_iso,
                ),
            )
            conn.commit()

    def get_report_history_for_user(self, user_id: int, limit: int = 20) -> List[Dict[str, Any]]:
        with self._get_conn() as conn:
            rows = conn.execute(
                """
                SELECT id, filename, report_type, test_count, abnormal_count, summary, created_at
                FROM report_history
                WHERE user_id = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_or_create_google_user(self, email: str, full_name: str, avatar_url: str = "") -> Dict[str, Any]:
        email_clean = email.strip().lower()
        with self._get_conn() as conn:
            now_iso = datetime.now(timezone.utc).isoformat()
            row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (email_clean,)).fetchone()
            if row:
                conn.execute("UPDATE users SET last_active_at = ? WHERE id = ?", (now_iso, row["id"]))
                conn.commit()
                return self._serialize_user(row)
            # Unusable random password hash for OAuth-only account
            random_hash = hash_password(secrets.token_urlsafe(32))
            cur = conn.execute(
                """
                INSERT INTO users (
                    full_name, email, mobile_number, password_hash,
                    date_of_birth, gender, avatar_url, terms_accepted, auth_provider, last_active_at, created_at, updated_at
                ) VALUES (?, ?, '', ?, '', '', ?, 1, 'google', ?, ?, ?)
                RETURNING id
                """,
                (full_name.strip() or email_clean.split("@")[0], email_clean, random_hash, avatar_url, now_iso, now_iso, now_iso),
            )
            user_id = cur.fetchone()["id"]
            default_profile = {
                "name": full_name.strip() or email_clean.split("@")[0],
                "age": None,
                "biological_sex": "Prefer not to say",
                "allergies": [],
                "medications": [],
                "chronic_conditions": [],
                "emergency_contact": None,
                "consent_given": True,
                "memory_enabled": True,
            }
            conn.execute(
                "INSERT INTO patient_profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?)",
                (user_id, json.dumps(default_profile), now_iso),
            )
            conn.commit()
            new_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._serialize_user(new_row)

    # ── Role Management (Server-side / CLI / One-Time Initial Setup) ─────────
    def admin_exists(self) -> bool:
        with self._get_conn() as conn:
            row = conn.execute("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").fetchone()
            return bool(row)

    def register_initial_admin(
        self,
        full_name: str,
        email: str,
        password: str,
        confirm_password: str,
        setup_token: str = "",
        client_ip: str = "local",
    ) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
        if self.admin_exists():
            self.log_audit_event(None, email, "admin_register_blocked", "admin_setup", "denied", "Admin already exists", client_ip)
            return None, "Initial administrator setup is already complete. Please sign in at Admin Login.", 403

        required_token = os.getenv("ADMIN_SETUP_TOKEN", "").strip()
        if required_token and not hmac.compare_digest((setup_token or "").strip(), required_token):
            self.log_audit_event(None, email, "admin_register_blocked", "admin_setup", "denied", "Invalid setup token", client_ip)
            return None, "Invalid or missing administrator setup token.", 403

        user, err = self.register_user(
            full_name=full_name,
            email=email,
            password=password,
            confirm_password=confirm_password,
            terms_accepted=True,
        )
        if err or not user:
            return None, err or "Failed to register administrator.", 400

        self.set_user_role(user["email"], "admin")
        updated = self.get_user_by_id(user["id"])
        self.log_audit_event(user["id"], user["email"], "admin_initial_register", "admin_account", "success", "Initial owner admin created", client_ip)
        return updated, None, 200

    def set_user_role(self, email: str, role: str) -> bool:
        if role not in ("user", "admin"):
            raise ValueError("Role must be 'user' or 'admin'")
        email_clean = email.strip().lower()
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            cur = conn.execute(
                "UPDATE users SET role = ?, token_version = COALESCE(token_version, 1) + 1, updated_at = ? WHERE LOWER(email) = ?",
                (role, now_iso, email_clean),
            )
            conn.commit()
            if cur.rowcount > 0:
                self.log_audit_event(None, "system_cli", "role_change", email_clean, "success", f"Set role={role}")
                return True
            return False

    # ── De-identified Telemetry & Audit Logging ──────────────────────────────
    def log_analytics_event(
        self,
        event_type: str,
        category: str,
        query_term: str = "",
        feature: str = "general",
        status: str = "ok",
        latency_ms: int = 0,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        now_iso = datetime.now(timezone.utc).isoformat()
        clean_term = re.sub(r"\s+", " ", (query_term or "").strip())[:100]
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT INTO analytics_events (
                    event_type, category, query_term, feature, status, latency_ms, metadata_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    event_type[:60],
                    category[:50],
                    clean_term,
                    feature[:50],
                    status[:30],
                    max(0, int(latency_ms)),
                    json.dumps(metadata or {}),
                    now_iso,
                ),
            )
            conn.commit()

    def log_audit_event(
        self,
        actor_user_id: Optional[int],
        actor_email: str,
        action: str,
        target: str = "",
        status: str = "success",
        details: str = "",
        ip_address: str = "",
    ):
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._get_conn() as conn:
            conn.execute(
                """
                INSERT INTO audit_logs (
                    actor_user_id, actor_email, action, target, status, details, ip_address, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    actor_user_id,
                    (actor_email or "")[:120],
                    action[:80],
                    (target or "")[:120],
                    status[:30],
                    (details or "")[:240],
                    (ip_address or "")[:60],
                    now_iso,
                ),
            )
            conn.commit()

    def get_audit_logs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._get_conn() as conn:
            rows = conn.execute(
                """
                SELECT id, actor_user_id, actor_email, action, target, status, details, ip_address, created_at
                FROM audit_logs
                ORDER BY id DESC
                LIMIT ?
                """,
                (min(max(1, limit), 200),),
            ).fetchall()
            return [dict(r) for r in rows]

    def get_admin_analytics(
        self,
        period: str = "all",
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        feature_filter: Optional[str] = None,
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        cutoff_iso: Optional[str] = None
        if period == "daily":
            cutoff_iso = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        elif period == "weekly":
            from datetime import timedelta
            cutoff_iso = (now - timedelta(days=7)).isoformat()
        elif period == "monthly":
            from datetime import timedelta
            cutoff_iso = (now - timedelta(days=30)).isoformat()
        elif period == "custom" and start_date:
            cutoff_iso = f"{start_date.strip()}T00:00:00"

        end_iso = f"{end_date.strip()}T23:59:59" if (period == "custom" and end_date) else None

        def _date_clause(col: str = "created_at") -> Tuple[str, List[Any]]:
            clauses, params = [], []
            if cutoff_iso:
                clauses.append(f"{col} >= ?")
                params.append(cutoff_iso)
            if end_iso:
                clauses.append(f"{col} <= ?")
                params.append(end_iso)
            return (" WHERE " + " AND ".join(clauses)) if clauses else "", params

        with self._get_conn() as conn:
            total_users = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"]
            google_users_count = conn.execute("SELECT COUNT(*) AS c FROM users WHERE auth_provider = 'google'").fetchone()["c"]
            email_users_count = total_users - google_users_count
            from datetime import timedelta
            active_cutoff = (now - timedelta(days=7)).isoformat()
            active_users_count = conn.execute(
                "SELECT COUNT(*) AS c FROM users WHERE COALESCE(last_active_at, updated_at, created_at) >= ?",
                (active_cutoff,),
            ).fetchone()["c"]
            growth_rows = conn.execute(
                "SELECT SUBSTR(created_at, 1, 10) AS day, COUNT(*) AS c FROM users GROUP BY day ORDER BY day ASC LIMIT 30"
            ).fetchall()
            user_growth = [{"date": r["day"], "count": r["c"]} for r in growth_rows if r["day"]]
            w_u, p_u = _date_clause("created_at")
            new_registrations = conn.execute(f"SELECT COUNT(*) AS c FROM users{w_u}", p_u).fetchone()["c"]

            w_ev, p_ev = _date_clause("created_at")
            if feature_filter and feature_filter != "all":
                w_ev = (w_ev + " AND feature = ?") if w_ev else " WHERE feature = ?"
                p_ev.append(feature_filter)

            ev_rows = conn.execute(
                f"SELECT event_type, category, query_term, feature, status, latency_ms, created_at FROM analytics_events{w_ev}",
                p_ev,
            ).fetchall()

            total_reports = conn.execute(f"SELECT COUNT(*) AS c FROM report_history{w_u}", p_u).fetchone()["c"]
            total_triage = conn.execute(f"SELECT COUNT(*) AS c FROM triage_history{w_u}", p_u).fetchone()["c"]
            total_handoffs = conn.execute(f"SELECT COUNT(*) AS c FROM doctor_handoffs{w_u}", p_u).fetchone()["c"]
            total_saved_places = conn.execute(f"SELECT COUNT(*) AS c FROM saved_places{w_u}", p_u).fetchone()["c"]

            triage_dist_rows = conn.execute(
                f"SELECT triage_category, COUNT(*) AS c FROM triage_history{w_u} GROUP BY triage_category",
                p_u,
            ).fetchall()

            login_success = conn.execute(
                "SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'login' AND status = 'success'"
            ).fetchone()["c"]
            login_failed = conn.execute(
                "SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'login' AND status != 'success'"
            ).fetchone()["c"]

        # Aggregate event metrics
        feature_counts: Dict[str, int] = {}
        med_terms: Dict[str, int] = {}
        symptom_terms: Dict[str, int] = {}
        hospital_specs: Dict[str, int] = {}
        doctor_specs: Dict[str, int] = {}
        location_terms: Dict[str, int] = {}
        topic_terms: Dict[str, int] = {}
        daily_counts: Dict[str, int] = {}
        latencies: List[int] = []
        failed_requests = 0
        voice_sessions = 0
        chat_sessions = 0
        hospital_searches = 0
        doctor_searches = 0
        med_searches = 0

        for r in ev_rows:
            feat = r["feature"]
            feature_counts[feat] = feature_counts.get(feat, 0) + 1
            if r["status"] != "ok":
                failed_requests += 1
            if r["latency_ms"] and r["latency_ms"] > 0:
                latencies.append(r["latency_ms"])
            day_key = (r["created_at"] or "")[:10]
            if day_key:
                daily_counts[day_key] = daily_counts.get(day_key, 0) + 1

            ev_type = r["event_type"]
            term = (r["query_term"] or "").strip()
            if feat == "voice":
                voice_sessions += 1
            if feat == "chat":
                chat_sessions += 1
            if ev_type in ("hospital_search", "care_search"):
                hospital_searches += 1
                if term:
                    hospital_specs[term] = hospital_specs.get(term, 0) + 1
            if ev_type == "doctor_search":
                doctor_searches += 1
                if term:
                    doctor_specs[term] = doctor_specs.get(term, 0) + 1
            if ev_type == "geocode_search" and term:
                location_terms[term] = location_terms.get(term, 0) + 1
            if feat == "medications":
                med_searches += 1
                if term:
                    med_terms[term] = med_terms.get(term, 0) + 1
            if feat == "triage" and term:
                symptom_terms[term] = symptom_terms.get(term, 0) + 1
            if term:
                topic_terms[term] = topic_terms.get(term, 0) + 1

        def _top_list(d: Dict[str, int], limit: int = 8) -> List[Dict[str, Any]]:
            return [
                {"term": k, "count": v}
                for k, v in sorted(d.items(), key=lambda kv: kv[1], reverse=True)[:limit]
            ]

        avg_latency = int(sum(latencies) / len(latencies)) if latencies else 0
        total_events = len(ev_rows)
        error_rate = round((failed_requests / total_events) * 100, 2) if total_events > 0 else 0.0

        triage_colors = {
            "GENERAL": "#10B981",
            "CONTACT_HEALTHCARE": "#F59E0B",
            "PROMPT_EVALUATION": "#F97316",
            "POTENTIAL_EMERGENCY": "#EF4444",
        }
        triage_total = sum(r["c"] for r in triage_dist_rows) or 1
        triage_distribution = [
            {
                "level": r["triage_category"].replace("_", " ").title(),
                "code": r["triage_category"],
                "count": r["c"],
                "percentage": round((r["c"] / triage_total) * 100, 1),
                "color": triage_colors.get(r["triage_category"], "#38BDF8"),
            }
            for r in triage_dist_rows
        ]

        return {
            "period": period,
            "feature_filter": feature_filter or "all",
            "privacy_notice": "All analytics are aggregated and de-identified from platform operational records. They represent application usage only, not disease prevalence.",
            "overview": {
                "total_registered_users": total_users,
                "active_users": active_users_count,
                "google_users_count": google_users_count,
                "email_users_count": email_users_count,
                "new_registrations": new_registrations,
                "total_conversations": chat_sessions,
                "voice_sessions": voice_sessions,
                "total_healthcare_searches": hospital_searches + doctor_searches + med_searches,
                "hospital_searches": hospital_searches,
                "doctor_searches": doctor_searches,
                "medication_searches": med_searches,
                "report_analyses_total": total_reports,
                "triage_assessments_total": total_triage,
                "doctor_handoffs_total": total_handoffs,
                "saved_places_total": total_saved_places,
                "failed_requests": failed_requests,
                "error_rate_percent": error_rate,
                "avg_response_latency_ms": avg_latency,
                "login_success_count": login_success,
                "login_failed_count": login_failed,
            },
            "triage_distribution": triage_distribution,
            "user_growth": user_growth,
            "feature_usage": [{"feature": k, "count": v} for k, v in sorted(feature_counts.items(), key=lambda kv: kv[1], reverse=True)],
            "daily_activity": [{"date": k, "count": v} for k, v in sorted(daily_counts.items())[-14:]],
            "search_analytics": {
                "top_medicines": _top_list(med_terms),
                "top_symptoms": _top_list(symptom_terms),
                "top_hospital_specialties": _top_list(hospital_specs),
                "top_doctor_specialties": _top_list(doctor_specs),
                "top_locations": _top_list(location_terms),
                "top_topics": _top_list(topic_terms),
            },
            "system_health": {
                "ai_engine_status": "Operational",
                "database_status": "PostgreSQL Connected" if self.is_postgres else "SQLite Connected",
                "safety_guardrails_status": "Active (Red-Flag Screening)",
                "rbac_status": "Admin Role Enforced",
            },
        }

    def get_admin_user_activity(self, limit: int = 50) -> List[Dict[str, Any]]:
        """
        Privacy-safe administrative user account overview:
        Returns account metadata only (no passwords, tokens, medical reports, or conversations).
        """
        with self._get_conn() as conn:
            rows = conn.execute(
                """
                SELECT id, full_name, email, role, auth_provider, created_at,
                       COALESCE(last_active_at, updated_at, created_at) AS last_active_at
                FROM users
                ORDER BY id DESC
                LIMIT ?
                """,
                (min(max(1, limit), 200),),
            ).fetchall()
            return [dict(r) for r in rows]


auth_service = AuthService()
