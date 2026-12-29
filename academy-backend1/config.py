from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # core
    DATABASE_URL: str
    DEBUG: bool = False
    ENVIRONMENT: str = "development"  # development | test | production
    SECRET_KEY: str
    ALGORITHM: str = "HS256"

    # auth
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    LOGIN_MAX_ATTEMPTS: int = 5
    LOGIN_LOCKOUT_MINUTES: int = 15

    # cookies / CORS (frontend and API must be same-site; see README)
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    COOKIE_SECURE: bool = False  # set True in production (HTTPS)
    COOKIE_SAMESITE: str = "lax"

    # mail (used by the password-reset phase; optional until then)
    BASE_URL: str = "http://localhost:8002"
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_FROM: str = ""

    # public website authentication. Empty = that feature is reported as unavailable.
    FRONTEND_URL: str = "http://localhost:5173"
    TURNSTILE_SECRET_KEY: str = ""
    TURNSTILE_ALLOWED_HOSTNAMES: list[str] = []  # empty = hostnames of CORS_ORIGINS
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = ""
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    FACEBOOK_APP_ID: str = ""
    FACEBOOK_APP_SECRET: str = ""
    FACEBOOK_GRAPH_VERSION: str = "v26.0"

    @field_validator("DATABASE_URL")
    @classmethod
    def _async_driver(cls, v: str) -> str:
        if v.startswith("postgresql://"):
            v = v.replace("postgresql://", "postgresql+asyncpg://", 1)
        return v

    @model_validator(mode="after")
    def _production_rules(self):
        if self.ENVIRONMENT == "production":
            if len(self.SECRET_KEY) < 32:
                raise ValueError("SECRET_KEY must be at least 32 characters in production")
            if not self.COOKIE_SECURE:
                raise ValueError("COOKIE_SECURE must be true in production")
        return self


setting = Settings()
