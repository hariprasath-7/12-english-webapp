"""FastAPI application entry point."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import engine
from app.core.exceptions import AppError
from app.core.logging import configure_logging, get_logger

settings = get_settings()
configure_logging(settings.log_level)
logger = get_logger(__name__)

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Backend API for the Tamil Nadu State Board 12th Standard English learning website. "
        "Provides Study Mode, Test Mode, progress tracking and administrator content management."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "apikey", "x-client-info"],
)


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    details = getattr(exc, "details", None)
    body = {"detail": exc.message, "code": exc.code}
    if details is not None:
        body["errors"] = details if isinstance(details, list) else [details]
        if not isinstance(details, list):
            body["details"] = details
    else:
        body["errors"] = []
    return JSONResponse(status_code=exc.status_code, content=body)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part not in ("body", "query", "path"))
        errors.append({"field": loc or "request", "message": err.get("msg", "Invalid value")})
    detail = errors[0]["message"] if errors else "Validation failed"
    return JSONResponse(status_code=422, content={"detail": detail, "code": "validation_error", "errors": errors})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Something went wrong on the server. Please try again.",
            "code": "internal_error",
            "errors": [],
        },
    )


@app.get("/", tags=["meta"])
def root():
    return {
        "name": settings.app_name,
        "status": "ok",
        "docs": "/docs",
        "api": settings.api_v1_prefix,
    }


@app.get("/health", tags=["meta"])
def health():
    database_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover
        logger.error("Health check database failure: %s", exc)
        database_ok = False
    return {
        "status": "ok" if database_ok else "degraded",
        "database": "ok" if database_ok else "unavailable",
        "storage_backend": settings.resolved_storage_backend,
        "ai_provider": settings.ai_provider,
        "ocr_provider": settings.ocr_provider,
        "environment": settings.app_env,
    }


app.include_router(api_router, prefix=settings.api_v1_prefix)
