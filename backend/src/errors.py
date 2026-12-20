"""Structured, user-safe API errors.

Internal diagnostics are logged to CloudWatch only and are never returned to clients.
"""

from __future__ import annotations

import json
import logging
from typing import Any

logger = logging.getLogger("secret_santa")
logger.setLevel(logging.INFO)


class AppError(Exception):
    """Domain error carrying only safe, user-facing information."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = 400,
        field_errors: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.field_errors = field_errors or {}


def make_response(
    status_code: int,
    payload: dict[str, Any],
    origin: str = "*",
) -> dict[str, Any]:
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Headers": "Authorization,Content-Type,X-Request-Id",
            "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
        "body": json.dumps(payload),
    }


def error_response(err: AppError, origin: str = "*", request_id: str | None = None) -> dict[str, Any]:
    body: dict[str, Any] = {
        "error": {
            "code": err.code,
            "message": err.message,
        }
    }
    if err.field_errors:
        body["error"]["fieldErrors"] = err.field_errors
    if request_id:
        body["error"]["reference"] = request_id
    return make_response(err.status_code, body, origin=origin)


def unexpected_error_response(exc: Exception, origin: str = "*", request_id: str | None = None) -> dict[str, Any]:
    # Technical details stay strictly in server-side logs.
    logger.exception("Unhandled backend failure [ref=%s]: %s", request_id or "none", type(exc).__name__)
    return error_response(
        AppError(
            code="SERVICE_UNAVAILABLE",
            message="Our magical delivery service is temporarily unavailable. Please try again shortly.",
            status_code=500,
        ),
        origin=origin,
        request_id=request_id,
    )
