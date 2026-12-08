from fastapi import Response
from config import setting

ACCESS, REFRESH, CSRF = "access_token", "refresh_token", "csrf_token"
_REFRESH_PATH = "/api/v1/auth"


def set_auth_cookies(response: Response, access: str, refresh: str, csrf: str) -> None:
    common = dict(secure=setting.COOKIE_SECURE, samesite=setting.COOKIE_SAMESITE)
    refresh_age = setting.REFRESH_TOKEN_EXPIRE_DAYS * 86400
    response.set_cookie(ACCESS, access, max_age=setting.ACCESS_TOKEN_EXPIRE_MINUTES * 60, httponly=True, path="/", **common)
    response.set_cookie(REFRESH, refresh, max_age=refresh_age, httponly=True, path=_REFRESH_PATH, **common)
    # Readable by the SPA so it can echo it in X-CSRF-Token (double-submit pattern).
    response.set_cookie(CSRF, csrf, max_age=refresh_age, httponly=False, path="/", **common)


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS, path="/")
    response.delete_cookie(REFRESH, path=_REFRESH_PATH)
    response.delete_cookie(CSRF, path="/")
