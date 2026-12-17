"""Authentication endpoints integrated from Axis-AI--main-auth with Google OAuth 2.0 support."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import urlencode, urlparse

import requests as http_requests
from dotenv import load_dotenv
from fastapi import APIRouter, Header, HTTPException, Request
from fastapi.responses import RedirectResponse
from google.auth.transport import requests as google_auth_requests
from google.oauth2 import id_token as google_id_token
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parent / ".env")

router = APIRouter(prefix="/api/auth", tags=["auth"])

DATA_ROOT = Path(__file__).resolve().parent / "data"
DATA_ROOT.mkdir(exist_ok=True)
USERS_FILE = DATA_ROOT / "users.json"
SECRET_FILE = DATA_ROOT / ".auth_secret"

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days
OAUTH_STATE_TTL_SECONDS = 60 * 10  # 10 minutes
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"

_mongo_client = None
_users_collection = None
_mongo_retry_after = 0.0
MONGO_RETRY_COOLDOWN_SECONDS = 30.0

MONGO_URI = os.getenv("MONGO_URI", "").strip()
if MONGO_URI:
    try:
        from pymongo import MongoClient

        mongo_kwargs: dict[str, Any] = {
            "serverSelectionTimeoutMS": 3000,
            "connectTimeoutMS": 3000,
            "socketTimeoutMS": 5000,
        }
        try:
            import certifi

            mongo_kwargs["tlsCAFile"] = certifi.where()
        except ImportError:
            pass
        _mongo_client = MongoClient(MONGO_URI, **mongo_kwargs)
        _users_collection = _mongo_client["axis_ai"]["users"]
    except Exception:
        _mongo_client = None
        _users_collection = None


def _can_try_mongo() -> bool:
    return _users_collection is not None and time.time() >= _mongo_retry_after


def _mark_mongo_unavailable() -> None:
    global _mongo_retry_after
    _mongo_retry_after = time.time() + MONGO_RETRY_COOLDOWN_SECONDS


def _google_client_id() -> str:
    return os.getenv("GOOGLE_CLIENT_ID", "").strip()


def _google_client_secret() -> str:
    return os.getenv("GOOGLE_CLIENT_SECRET", "").strip()


def _google_redirect_uri(request: Request | None = None) -> str:
    configured = os.getenv("GOOGLE_REDIRECT_URI", "").strip()
    if configured:
        return configured
    if request is not None:
        base = str(request.base_url).rstrip("/")
        return f"{base}/api/auth/google/callback"
    return "http://localhost:5173/api/auth/google/callback"


def _frontend_origin(request: Request) -> str:
    configured = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
    if configured:
        return configured
    for header_name in ("origin", "referer"):
        raw = request.headers.get(header_name, "").strip()
        if raw:
            parsed = urlparse(raw)
            if parsed.scheme in ("http", "https") and parsed.netloc:
                return f"{parsed.scheme}://{parsed.netloc}"
    return str(request.base_url).rstrip("/")


def _safe_next_path(raw: str | None) -> str:
    if not raw or not isinstance(raw, str):
        return "/app"
    if raw.startswith("/app") and not raw.startswith("//"):
        return raw
    return "/app"


def _get_auth_secret() -> bytes:
    env_secret = (os.getenv("JWT_SECRET") or os.getenv("AUTH_SECRET") or "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    if SECRET_FILE.exists():
        stored = SECRET_FILE.read_text(encoding="utf-8").strip()
        if stored:
            return stored.encode("utf-8")
    generated = secrets.token_hex(32)
    SECRET_FILE.write_text(generated, encoding="utf-8")
    try:
        os.chmod(SECRET_FILE, 0o600)
    except OSError:
        pass
    return generated.encode("utf-8")


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    salt_hex = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        200_000,
    )
    return salt_hex, derived.hex()


def _verify_password(password: str, salt_hex: str, password_hash: str) -> bool:
    if not salt_hex or not password_hash:
        return False
    _, candidate = _hash_password(password, salt=salt_hex)
    return hmac.compare_digest(candidate, password_hash)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def _sign_payload(payload: dict[str, Any]) -> str:
    encoded_payload = _b64url_encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    )
    sig = hmac.new(
        _get_auth_secret(),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{encoded_payload}.{_b64url_encode(sig)}"


def _verify_signed_payload(token: str, expired_msg: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 2:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")
    encoded_payload, encoded_sig = parts
    expected_sig = hmac.new(
        _get_auth_secret(),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    try:
        actual_sig = _b64url_decode(encoded_sig)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise HTTPException(status_code=401, detail="Invalid authentication token.")
    try:
        payload = json.loads(_b64url_decode(encoded_payload).decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")
    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail=expired_msg)
    return payload


def _create_token(user: dict[str, Any]) -> str:
    return _sign_payload(
        {
            "sub": user["id"],
            "email": user["email"],
            "fullname": user["fullname"],
            "exp": int(time.time()) + TOKEN_TTL_SECONDS,
        }
    )


def _verify_token(token: str) -> dict[str, Any]:
    return _verify_signed_payload(token, "Session expired. Please log in again.")


def _read_local_users() -> list[dict[str, Any]]:
    if not USERS_FILE.exists():
        return []
    try:
        data = json.loads(USERS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _write_local_users(users: list[dict[str, Any]]) -> None:
    USERS_FILE.write_text(json.dumps(users, indent=2), encoding="utf-8")


def _find_user_by_email(email: str) -> dict[str, Any] | None:
    normalized = _normalize_email(email)
    if _can_try_mongo():
        try:
            return _users_collection.find_one({"email": normalized}, {"_id": 0})
        except Exception:
            _mark_mongo_unavailable()
    for user in _read_local_users():
        if user.get("email") == normalized:
            return user
    return None


def _find_user_by_id(user_id: str) -> dict[str, Any] | None:
    if _can_try_mongo():
        try:
            return _users_collection.find_one({"id": user_id}, {"_id": 0})
        except Exception:
            _mark_mongo_unavailable()
    for user in _read_local_users():
        if user.get("id") == user_id:
            return user
    return None


def _save_user(user: dict[str, Any]) -> None:
    if _can_try_mongo():
        try:
            _users_collection.replace_one({"email": user["email"]}, user, upsert=True)
            return
        except Exception:
            _mark_mongo_unavailable()
    users = _read_local_users()
    users = [u for u in users if u.get("email") != user["email"]]
    users.append(user)
    _write_local_users(users)


def _upsert_google_user(
    google_sub: str, email: str, fullname: str, avatar: str | None = None
) -> dict[str, Any]:
    normalized_email = _normalize_email(email)
    clean_name = (fullname or "").strip() or normalized_email.split("@")[0]
    existing = _find_user_by_email(normalized_email)
    if existing is not None:
        updated = dict(existing)
        updated["google_sub"] = google_sub
        if not updated.get("fullname"):
            updated["fullname"] = clean_name
        if avatar:
            updated["avatar"] = avatar
        if not updated.get("provider"):
            updated["provider"] = "google"
        _save_user(updated)
        return updated

    user = {
        "id": uuid.uuid4().hex,
        "fullname": clean_name,
        "email": normalized_email,
        "provider": "google",
        "google_sub": google_sub,
        "avatar": avatar or "",
        "created": time.time(),
    }
    _save_user(user)
    return user


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "fullname": user["fullname"],
        "email": user["email"],
        "provider": user.get("provider", "password"),
        "avatar": user.get("avatar", ""),
        "created": user.get("created"),
    }


def _verify_google_id_token(token_str: str, client_id: str) -> dict[str, Any]:
    try:
        info = google_id_token.verify_oauth2_token(
            token_str,
            google_auth_requests.Request(),
            client_id,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=401, detail=f"Invalid Google ID token: {exc}"
        ) from exc

    if not info.get("email"):
        raise HTTPException(
            status_code=400, detail="Google account did not provide an email address."
        )
    if info.get("email_verified") is False:
        raise HTTPException(
            status_code=401, detail="Google account email is not verified."
        )
    return info


def _verify_google_access_token(access_token: str, client_id: str) -> dict[str, Any]:
    try:
        ti_resp = http_requests.get(
            GOOGLE_TOKENINFO_URL,
            params={"access_token": access_token},
            timeout=10,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502, detail="Could not reach Google to verify access token."
        ) from exc

    if ti_resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google access token.")

    ti = ti_resp.json()
    aud = ti.get("aud") or ti.get("azp")
    if aud != client_id:
        raise HTTPException(
            status_code=401,
            detail="Google access token does not match this application.",
        )

    try:
        ui_resp = http_requests.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502, detail="Could not load profile from Google."
        ) from exc

    if ui_resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Failed to fetch Google user profile.")

    info = ui_resp.json()
    if not info.get("email"):
        raise HTTPException(
            status_code=400, detail="Google account did not provide an email address."
        )
    if info.get("email_verified") is False:
        raise HTTPException(
            status_code=401, detail="Google account email is not verified."
        )
    return info


class SignupRequest(BaseModel):
    fullname: str = Field(min_length=2, max_length=100)
    email: str
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)


class GoogleTokenRequest(BaseModel):
    credential: str | None = None
    access_token: str | None = None


@router.get("/providers")
def auth_providers(request: Request):
    client_id = _google_client_id()
    client_secret = _google_client_secret()
    if client_id and client_secret:
        mode = "oauth"
    elif client_id:
        mode = "gsi"
    else:
        mode = "unconfigured"

    return {
        "google": {
            "enabled": bool(client_id),
            "mode": mode,
            "client_id": client_id or None,
            "redirect_uri": _google_redirect_uri(request),
        }
    }


@router.get("/db-status")
def database_status():
    if _mongo_client is None:
        return {
            "status": "local",
            "message": "Using local file storage (MONGO_URI not configured).",
            "storage": "local_json",
        }
    try:
        from pymongo.errors import PyMongoError

        try:
            _mongo_client.admin.command("ping")
            return {
                "status": "success",
                "message": "MongoDB connected successfully!",
                "database": "axis_ai",
                "storage": "mongodb",
            }
        except PyMongoError:
            raise HTTPException(status_code=503, detail="Could not connect to MongoDB.")
    except ImportError:
        return {
            "status": "local",
            "message": "Using local file storage.",
            "storage": "local_json",
        }


@router.post("/signup")
def signup(payload: SignupRequest):
    fullname = payload.fullname.strip()
    email = _normalize_email(payload.email)
    password = payload.password

    if len(fullname) < 2:
        raise HTTPException(status_code=400, detail="Full name must be at least 2 characters.")
    if not EMAIL_PATTERN.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    if len(password) < 8:
        raise HTTPException(
            status_code=400, detail="Password must contain at least 8 characters."
        )

    existing = _find_user_by_email(email)
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please log in.",
        )

    salt_hex, password_hash = _hash_password(password)
    user = {
        "id": uuid.uuid4().hex,
        "fullname": fullname,
        "email": email,
        "provider": "password",
        "salt": salt_hex,
        "password_hash": password_hash,
        "created": time.time(),
    }
    _save_user(user)
    token = _create_token(user)
    return {
        "message": "Account created successfully!",
        "token": token,
        "user": _public_user(user),
    }


@router.post("/login")
def login(payload: LoginRequest):
    email = _normalize_email(payload.email)
    if not EMAIL_PATTERN.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")

    user = _find_user_by_email(email)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user.get("password_hash") and user.get("provider") == "google":
        raise HTTPException(
            status_code=401,
            detail="This account uses Google Sign-In. Please click 'Continue with Google'.",
        )

    if not _verify_password(
        payload.password, user.get("salt", ""), user.get("password_hash", "")
    ):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = _create_token(user)
    return {
        "message": "Logged in successfully!",
        "token": token,
        "user": _public_user(user),
    }


@router.get("/google/login")
def google_login(request: Request, next: str = "/app"):
    client_id = _google_client_id()
    client_secret = _google_client_secret()
    frontend_origin = _frontend_origin(request)
    safe_next = _safe_next_path(next)

    if not client_id or not client_secret:
        params = urlencode(
            {
                "error": (
                    "Google OAuth is not configured yet. Set GOOGLE_CLIENT_ID and "
                    "GOOGLE_CLIENT_SECRET in backend/.env."
                )
            }
        )
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    redirect_uri = _google_redirect_uri(request)
    state = _sign_payload(
        {
            "kind": "google_oauth_state",
            "nonce": secrets.token_hex(12),
            "next": safe_next,
            "redirect_uri": redirect_uri,
            "frontend_origin": frontend_origin,
            "exp": int(time.time()) + OAUTH_STATE_TTL_SECONDS,
        }
    )

    auth_params = urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "prompt": "select_account",
        }
    )
    return RedirectResponse(url=f"{GOOGLE_AUTH_URL}?{auth_params}", status_code=302)


@router.get("/google/callback")
def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
):
    fallback_origin = _frontend_origin(request)

    if not state:
        params = urlencode({"error": "Missing OAuth state parameter. Please try again."})
        return RedirectResponse(url=f"{fallback_origin}/auth?{params}", status_code=302)

    try:
        state_data = _verify_signed_payload(
            state, "Google sign-in session expired. Please try again."
        )
        if state_data.get("kind") != "google_oauth_state":
            raise HTTPException(status_code=400, detail="Invalid OAuth state.")
    except HTTPException as exc:
        params = urlencode({"error": exc.detail})
        return RedirectResponse(url=f"{fallback_origin}/auth?{params}", status_code=302)

    frontend_origin = state_data.get("frontend_origin") or fallback_origin
    safe_next = _safe_next_path(state_data.get("next"))
    redirect_uri = state_data.get("redirect_uri") or _google_redirect_uri(request)

    if error:
        message = (
            "Google sign-in was cancelled."
            if error == "access_denied"
            else f"Google sign-in failed: {error}"
        )
        params = urlencode({"error": message})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    if not code:
        params = urlencode({"error": "Google did not return an authorization code."})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    client_id = _google_client_id()
    client_secret = _google_client_secret()
    if not client_id or not client_secret:
        params = urlencode({"error": "Google OAuth credentials are missing on the server."})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    try:
        token_resp = http_requests.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
            timeout=15,
        )
    except Exception:
        params = urlencode({"error": "Could not reach Google authentication servers."})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    if token_resp.status_code != 200:
        detail = "Google token exchange failed. Verify GOOGLE_CLIENT_SECRET and redirect URI."
        try:
            err_json = token_resp.json()
            if err_json.get("error_description"):
                detail = f"Google sign-in failed: {err_json['error_description']}"
        except Exception:
            pass
        params = urlencode({"error": detail})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    token_data = token_resp.json()
    id_token_str = token_data.get("id_token")
    access_token = token_data.get("access_token")

    try:
        if id_token_str:
            info = _verify_google_id_token(id_token_str, client_id)
        elif access_token:
            info = _verify_google_access_token(access_token, client_id)
        else:
            raise HTTPException(
                status_code=400, detail="Google response did not include a valid token."
            )
    except HTTPException as exc:
        params = urlencode({"error": exc.detail})
        return RedirectResponse(url=f"{frontend_origin}/auth?{params}", status_code=302)

    user = _upsert_google_user(
        google_sub=str(info.get("sub", "")),
        email=str(info["email"]),
        fullname=str(info.get("name") or info.get("given_name") or ""),
        avatar=str(info.get("picture") or ""),
    )
    session_token = _create_token(user)
    fragment = urlencode({"token": session_token, "next": safe_next})
    return RedirectResponse(
        url=f"{frontend_origin}/auth/callback#{fragment}", status_code=302
    )


@router.post("/google")
def google_token_login(payload: GoogleTokenRequest):
    client_id = _google_client_id()
    if not client_id:
        raise HTTPException(
            status_code=503,
            detail="Google authentication is not configured. Set GOOGLE_CLIENT_ID in backend/.env.",
        )

    if payload.credential:
        info = _verify_google_id_token(payload.credential, client_id)
    elif payload.access_token:
        info = _verify_google_access_token(payload.access_token, client_id)
    else:
        raise HTTPException(
            status_code=400, detail="Provide a Google credential or access_token."
        )

    user = _upsert_google_user(
        google_sub=str(info.get("sub", "")),
        email=str(info["email"]),
        fullname=str(info.get("name") or info.get("given_name") or ""),
        avatar=str(info.get("picture") or ""),
    )
    session_token = _create_token(user)
    return {
        "message": "Signed in with Google successfully!",
        "token": session_token,
        "user": _public_user(user),
    }


@router.get("/me")
def me(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.split(" ", 1)[1].strip()
    payload = _verify_token(token)
    user = _find_user_by_id(payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="Account no longer exists.")
    return {"user": _public_user(user)}


@router.post("/logout")
def logout():
    return {"message": "Logged out successfully."}
