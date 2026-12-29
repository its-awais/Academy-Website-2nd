"""Server-side OAuth 2.0 authorization-code flow for Google (OpenID Connect, PKCE) and Facebook Login.

The flow's state travels in a signed, short-lived, httpOnly cookie, which ties the callback to the
browser that started it."""
import base64
import hashlib
import hmac
import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import jwt

from app.core.errors import AppError
from config import setting

GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
PROVIDERS = ("google", "facebook")
FLOW_TTL = timedelta(minutes=10)
log = logging.getLogger("academy")


@dataclass
class Profile:
    provider: str
    user_id: str
    name: str
    email: str | None
    email_verified: bool


def is_configured(provider: str) -> bool:
    if provider == "google":
        return bool(setting.GOOGLE_CLIENT_ID and setting.GOOGLE_CLIENT_SECRET)
    return bool(setting.FACEBOOK_APP_ID and setting.FACEBOOK_APP_SECRET)


def redirect_uri(provider: str) -> str:
    return f"{setting.BASE_URL.rstrip('/')}/api/v1/public-auth/social/{provider}/callback"


def safe_next(path: str | None) -> str:
    """Only internal public pages; blocks open redirects and staff pages."""
    if (not path or not path.startswith("/") or path.startswith("//") or "\\" in path
            or any(ord(c) < 33 for c in path)):
        return "/account"
    first = path.split("?")[0].split("#")[0].split("/")[1]
    return path if first in {"", "account", "courses", "about", "contact"} else "/account"


def sign(payload: dict, kind: str) -> str:
    return jwt.encode({**payload, "type": kind, "exp": datetime.now(timezone.utc) + FLOW_TTL},
                      setting.SECRET_KEY, algorithm=setting.ALGORITHM)


def unsign(token: str | None, kind: str) -> dict | None:
    try:
        payload = jwt.decode(token or "", setting.SECRET_KEY, algorithms=[setting.ALGORITHM])
    except jwt.PyJWTError:
        return None
    return payload if payload.get("type") == kind else None


def start(provider: str, next_path: str | None, link_user_id: str | None = None) -> tuple[str, str]:
    """Returns (authorization URL, value for the state cookie)."""
    if not is_configured(provider):
        raise AppError(503, "not_configured", f"{provider.title()} sign-in is not available yet")
    flow = {"provider": provider, "state": secrets.token_urlsafe(32), "nonce": secrets.token_urlsafe(32),
            "verifier": secrets.token_urlsafe(48), "next": safe_next(next_path), "link": link_user_id}
    params = {"redirect_uri": redirect_uri(provider), "response_type": "code", "state": flow["state"]}
    if provider == "google":
        challenge = base64.urlsafe_b64encode(hashlib.sha256(flow["verifier"].encode()).digest()).rstrip(b"=").decode()
        params |= {"client_id": setting.GOOGLE_CLIENT_ID, "scope": "openid email profile", "nonce": flow["nonce"],
                   "code_challenge": challenge, "code_challenge_method": "S256", "prompt": "select_account"}
        url = f"{GOOGLE_AUTH}?{urlencode(params)}"
    else:
        params |= {"client_id": setting.FACEBOOK_APP_ID, "scope": "email,public_profile"}
        url = f"https://www.facebook.com/{setting.FACEBOOK_GRAPH_VERSION}/dialog/oauth?{urlencode(params)}"
    return url, sign(flow, "oauth_state")


async def fetch_profile(provider: str, code: str, flow: dict) -> Profile:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            if provider == "google":
                return await _google(client, code, flow)
            return await _facebook(client, code)
    except (httpx.HTTPError, ValueError, KeyError, jwt.PyJWTError) as exc:
        log.warning("%s sign-in failed: %s", provider, type(exc).__name__)  # exc text may contain secrets
        raise AppError(502, "provider_failed", "Sign-in with the provider failed")


async def _google(client: httpx.AsyncClient, code: str, flow: dict) -> Profile:
    r = await client.post(GOOGLE_TOKEN, data={
        "grant_type": "authorization_code", "code": code, "redirect_uri": redirect_uri("google"),
        "client_id": setting.GOOGLE_CLIENT_ID, "client_secret": setting.GOOGLE_CLIENT_SECRET,
        "code_verifier": flow["verifier"]})
    # The ID token comes straight from Google over TLS, which OpenID Connect Core 3.1.3.7 accepts
    # in place of a signature check for this flow. Its claims are still validated.
    claims = jwt.decode(r.raise_for_status().json()["id_token"], options={"verify_signature": False})
    expired = claims.get("exp", 0) < datetime.now(timezone.utc).timestamp()
    if (claims.get("iss") not in ("https://accounts.google.com", "accounts.google.com")
            or claims.get("aud") != setting.GOOGLE_CLIENT_ID or expired
            or not hmac.compare_digest(str(claims.get("nonce", "")), flow["nonce"])):
        raise ValueError("invalid id token")
    email = claims.get("email")
    return Profile("google", str(claims["sub"]), claims.get("name") or "", email.lower() if email else None,
                   claims.get("email_verified") is True)


async def _facebook(client: httpx.AsyncClient, code: str) -> Profile:
    graph = f"https://graph.facebook.com/{setting.FACEBOOK_GRAPH_VERSION}"
    r = await client.get(f"{graph}/oauth/access_token", params={
        "client_id": setting.FACEBOOK_APP_ID, "client_secret": setting.FACEBOOK_APP_SECRET,
        "redirect_uri": redirect_uri("facebook"), "code": code})
    token = r.raise_for_status().json()["access_token"]
    proof = hmac.new(setting.FACEBOOK_APP_SECRET.encode(), token.encode(), hashlib.sha256).hexdigest()
    r = await client.get(f"{graph}/me", headers={"Authorization": f"Bearer {token}"},
                         params={"fields": "id,name,email", "appsecret_proof": proof})
    me = r.raise_for_status().json()
    email = me.get("email")
    # Facebook gives no "verified" flag, so its address is only a suggestion that we verify ourselves.
    return Profile("facebook", str(me["id"]), me.get("name") or "", email.lower() if email else None, False)
