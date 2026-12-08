from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.Router.api import api_router
from app.core.core import lifespan
from app.core.errors import register_exception_handlers
from app.middleware.request_context import RequestContextMiddleware
from config import setting

_docs = setting.ENVIRONMENT != "production"
app = FastAPI(title="Academy Management System API", version="0.2.0", lifespan=lifespan,
              docs_url="/docs" if _docs else None, redoc_url=None, openapi_url="/openapi.json" if _docs else None)

app.add_middleware(RequestContextMiddleware)
app.add_middleware(CORSMiddleware, allow_origins=setting.CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
                   allow_headers=["Content-Type", "X-CSRF-Token"], expose_headers=["X-Request-ID"])
register_exception_handlers(app)
app.include_router(api_router)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok"}
