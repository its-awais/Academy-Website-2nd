"""Cookies for public-website accounts. Different names from the staff cookies, so the two
sessions can coexist in one browser and neither can be mistaken for the other."""
from fastapi import Response

from config import setting

PUBLIC_ACCESS, PUBLIC_REFRESH, PUBLIC_CSRF = "public_access_token", "public_refresh_token", "public_csrf_token"
_REFRESH_PATH = "/api/v1/public-auth"


def set_public_cookies(response: Response, access: str, refresh: str, csrf: str) -> None:
    common = dict(secure=setting.COOKIE_SECURE, samesite=setting.COOKIE_SAMESITE)
    age = setting.REFRESH_TOKEN_EXPIRE_DAYS * 86400
    response.set_cookie(PUBLIC_ACCESS, access, max_age=setting.ACCESS_TOKEN_EXPIRE_MINUTES * 60, httponly=True, path="/", **common)
    response.set_cookie(PUBLIC_REFRESH, refresh, max_age=age, httponly=True, path=_REFRESH_PATH, **common)
    response.set_cookie(PUBLIC_CSRF, csrf, max_age=age, httponly=False, path="/", **common)


def clear_public_cookies(response: Response) -> None:
    response.delete_cookie(PUBLIC_ACCESS, path="/")
    response.delete_cookie(PUBLIC_REFRESH, path=_REFRESH_PATH)
    response.delete_cookie(PUBLIC_CSRF, path="/")
