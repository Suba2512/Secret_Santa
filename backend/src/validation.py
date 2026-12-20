"""Input validation helpers for Secret Santa, Sorted."""

from __future__ import annotations

import re
from datetime import date
from urllib.parse import urlparse

from errors import AppError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
INVITE_CODE_RE = re.compile(r"^[A-Z0-9]{4,12}$")

SUPPORTED_MUSIC_HOSTS = {
    "open.spotify.com": "Spotify",
    "spotify.link": "Spotify",
    "music.apple.com": "Apple Music",
    "www.youtube.com": "YouTube",
    "youtube.com": "YouTube",
    "youtu.be": "YouTube",
    "music.youtube.com": "YouTube Music",
}

ALLOWED_GIFT_TRANSITIONS: dict[str, set[str]] = {
    "planning": {"acquired"},
    "acquired": {"planning", "wrapped"},
    "wrapped": {"acquired", "delivered"},
    "delivered": set(),
}


def require_text(value: object, field: str, label: str, max_len: int = 200) -> str:
    if not isinstance(value, str) or not value.strip():
        raise AppError(
            "VALIDATION_ERROR",
            f"Please enter a valid {label}.",
            400,
            {field: f"{label.capitalize()} is required."},
        )
    cleaned = value.strip()
    if len(cleaned) > max_len:
        raise AppError(
            "VALIDATION_ERROR",
            f"Please keep {label} under {max_len} characters.",
            400,
            {field: f"Must be {max_len} characters or fewer."},
        )
    return cleaned


def validate_email(value: object) -> str:
    email = require_text(value, "email", "email address", 180).lower()
    if not EMAIL_RE.match(email):
        raise AppError(
            "INVALID_EMAIL",
            "Please enter a valid email address.",
            400,
            {"email": "Use an address like name@example.com."},
        )
    return email


def validate_budget(value: object) -> float:
    try:
        budget = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        raise AppError(
            "INVALID_BUDGET",
            "Please enter a valid gift budget.",
            400,
            {"budget": "Enter a number greater than zero."},
        ) from None
    if budget <= 0 or budget > 1000000:
        raise AppError(
            "INVALID_BUDGET",
            "Please choose a budget between 1 and 1,000,000.",
            400,
            {"budget": "Budget must be between 1 and 1,000,000."},
        )
    return round(budget, 2)


def validate_exchange_date(value: object, allow_past: bool = False) -> str:
    raw = require_text(value, "exchangeDate", "exchange date", 32)
    try:
        parsed = date.fromisoformat(raw[:10])
    except ValueError:
        raise AppError(
            "INVALID_DATE",
            "Please pick a valid exchange date.",
            400,
            {"exchangeDate": "Use YYYY-MM-DD format."},
        ) from None
    if not allow_past and parsed < date.today():
        raise AppError(
            "INVALID_DATE",
            "The exchange date cannot be in the past.",
            400,
            {"exchangeDate": "Choose today or a future date."},
        )
    return parsed.isoformat()


def validate_invite_code(value: object) -> str:
    code = require_text(value, "inviteCode", "invitation code", 16).upper().replace("-", "").replace(" ", "")
    if not INVITE_CODE_RE.match(code):
        raise AppError(
            "INVALID_INVITE",
            "That invitation code does not look quite right.",
            400,
            {"inviteCode": "Enter the 4–12 character code shared by your organiser."},
        )
    return code


def validate_https_url(value: object, field: str = "url") -> str:
    raw = require_text(value, field, "link", 500)
    parsed = urlparse(raw)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise AppError(
            "INVALID_URL",
            "Please enter a complete web link starting with https://.",
            400,
            {field: "Link must start with https:// or http://."},
        )
    return raw


def validate_song_url(value: object) -> tuple[str, str]:
    url = validate_https_url(value, field="songUrl")
    host = (urlparse(url).hostname or "").lower()
    provider = SUPPORTED_MUSIC_HOSTS.get(host)
    if not provider:
        raise AppError(
            "UNSUPPORTED_MUSIC_PROVIDER",
            "That music link isn't supported yet. Try Spotify, Apple Music, or YouTube.",
            400,
            {"songUrl": "Supported providers: Spotify, Apple Music, YouTube."},
        )
    return url, provider


def validate_gift_transition(current: str, target: str) -> None:
    if target not in ALLOWED_GIFT_TRANSITIONS:
        raise AppError(
            "INVALID_STATUS_TRANSITION",
            "That gift stage isn't recognized.",
            400,
        )
    if current == target:
        return
    if target not in ALLOWED_GIFT_TRANSITIONS.get(current, set()):
        raise AppError(
            "INVALID_STATUS_TRANSITION",
            "That gift stage can't move directly to the selected step.",
            409,
        )
