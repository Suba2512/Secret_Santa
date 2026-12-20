"""Secret Santa, Sorted - AWS Lambda HTTP API handler.

Single-table DynamoDB schema (PK / SK, GSI1PK / GSI1SK):
- Exchange metadata:   PK=EXCHANGE#{id}   SK=META
- Invite lookup:       PK=INVITE#{code}   SK=META
- Membership:          PK=EXCHANGE#{id}   SK=MEMBER#{userId}
                       GSI1PK=USER#{userId}  GSI1SK=EXCHANGE#{id}
- Exclusions:          PK=EXCHANGE#{id}   SK=EXCLUSIONS
- Assignment (giver):  PK=EXCHANGE#{id}   SK=ASSIGN#{giverId}
- Wishlist (user):     PK=EXCHANGE#{id}   SK=WISH#{userId}
- Message:             PK=EXCHANGE#{id}   SK=MSG#{ts}#{msgId}
- Song dedication:     PK=EXCHANGE#{id}   SK=SONG#{userId}
- Gift status:         PK=GIFT#{giftId}   SK=META
                       GSI1PK=EXCHANGE#{id}  GSI1SK=GIFT#{giverId}

Security guarantees:
- User identity is read strictly from verified API Gateway Cognito JWT claims.
- Membership and organiser permissions are enforced on every protected route.
- Full matching maps are never returned to any client (not even the organiser).
"""

from __future__ import annotations

import json
import os
import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key

from errors import AppError, error_response, make_response, unexpected_error_response
from matching import generate_assignments
from validation import (
    require_text,
    validate_budget,
    validate_email,
    validate_exchange_date,
    validate_gift_transition,
    validate_https_url,
    validate_invite_code,
    validate_song_url,
)

TABLE_NAME = os.environ.get("TABLE_NAME", "secret-santa-sorted-prod")
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

_dynamodb = None


def _table():
    global _dynamodb
    if _dynamodb is None:
        _dynamodb = boto3.resource("dynamodb").Table(TABLE_NAME)
    return _dynamodb


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _to_json_safe(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value) if value % 1 else int(value)
    if isinstance(value, dict):
        return {k: _to_json_safe(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_json_safe(v) for v in value]
    return value


def _pick_origin(event: dict[str, Any]) -> str:
    if "*" in ALLOWED_ORIGINS:
        return "*"
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    req_origin = headers.get("origin", "")
    return req_origin if req_origin in ALLOWED_ORIGINS else ALLOWED_ORIGINS[0]


def _get_user(event: dict[str, Any]) -> dict[str, str]:
    claims = (
        event.get("requestContext", {})
        .get("authorizer", {})
        .get("jwt", {})
        .get("claims", {})
    )
    user_id = claims.get("sub")
    if not user_id:
        raise AppError("UNAUTHORIZED", "Please sign in to enter the kingdom.", 401)
    email = str(claims.get("email", "")).lower()
    name = str(claims.get("name") or (email.split("@")[0] if email else "Guest")).strip()
    return {"userId": str(user_id), "email": email, "name": name}


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    raw = event.get("body")
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        raise AppError("INVALID_REQUEST", "We couldn't read that request. Please try again.", 400) from None
    if not isinstance(data, dict):
        raise AppError("INVALID_REQUEST", "Please send valid form details.", 400)
    return data


def _require_member(exchange_id: str, user_id: str) -> dict[str, Any]:
    resp = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"MEMBER#{user_id}"})
    member = resp.get("Item")
    if not member:
        raise AppError("FORBIDDEN", "You don't have access to this exchange.", 403)
    return member


def _require_organiser(exchange_id: str, user_id: str) -> dict[str, Any]:
    member = _require_member(exchange_id, user_id)
    if member.get("role") != "organiser":
        raise AppError("FORBIDDEN", "Only the exchange organiser can perform this action.", 403)
    return member


def _get_exchange_meta(exchange_id: str) -> dict[str, Any]:
    resp = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": "META"})
    item = resp.get("Item")
    if not item:
        raise AppError("NOT_FOUND", "We couldn't find that exchange.", 404)
    return item


def _list_members(exchange_id: str) -> list[dict[str, Any]]:
    resp = _table().query(
        KeyConditionExpression=Key("PK").eq(f"EXCHANGE#{exchange_id}") & Key("SK").begins_with("MEMBER#")
    )
    return resp.get("Items", [])


def _generate_invite_code() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(6))


def _serialize_exchange(meta: dict[str, Any], role: str) -> dict[str, Any]:
    return {
        "id": meta["exchangeId"],
        "name": meta["name"],
        "description": meta.get("description", ""),
        "budget": _to_json_safe(meta["budget"]),
        "currency": meta.get("currency", "INR"),
        "exchangeDate": meta["exchangeDate"],
        "status": meta.get("status", "open"),
        "maxParticipants": int(meta.get("maxParticipants", 30)),
        "inviteCode": meta["inviteCode"] if role == "organiser" or meta.get("status") == "open" else None,
        "role": role,
        "createdAt": meta["createdAt"],
        "drawnAt": meta.get("drawnAt"),
    }


def _handle_list_exchanges(user: dict[str, str]) -> dict[str, Any]:
    resp = _table().query(
        IndexName="GSI1",
        KeyConditionExpression=Key("GSI1PK").eq(f"USER#{user['userId']}") & Key("GSI1SK").begins_with("EXCHANGE#"),
    )
    exchanges = []
    for membership in resp.get("Items", []):
        exchange_id = membership["exchangeId"]
        meta_resp = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": "META"})
        meta = meta_resp.get("Item")
        if meta:
            exchanges.append(_serialize_exchange(meta, membership.get("role", "participant")))
    exchanges.sort(key=lambda x: x["createdAt"], reverse=True)
    return {"exchanges": exchanges}


def _handle_create_exchange(user: dict[str, str], body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    name = require_text(body.get("name"), "name", "exchange name", 80)
    description = str(body.get("description", "")).strip()[:280]
    budget = validate_budget(body.get("budget"))
    currency = require_text(body.get("currency", "INR"), "currency", "currency", 8).upper()
    exchange_date = validate_exchange_date(body.get("exchangeDate"))
    max_participants = int(body.get("maxParticipants", 30))
    if max_participants < 3 or max_participants > 100:
        raise AppError("VALIDATION_ERROR", "Participant limit must be between 3 and 100.", 400)

    exchange_id = uuid.uuid4().hex[:12]
    invite_code = _generate_invite_code()
    now = _now_iso()

    meta = {
        "PK": f"EXCHANGE#{exchange_id}",
        "SK": "META",
        "exchangeId": exchange_id,
        "name": name,
        "description": description,
        "budget": Decimal(str(budget)),
        "currency": currency,
        "exchangeDate": exchange_date,
        "status": "open",
        "maxParticipants": max_participants,
        "inviteCode": invite_code,
        "organiserId": user["userId"],
        "createdAt": now,
    }
    membership = {
        "PK": f"EXCHANGE#{exchange_id}",
        "SK": f"MEMBER#{user['userId']}",
        "GSI1PK": f"USER#{user['userId']}",
        "GSI1SK": f"EXCHANGE#{exchange_id}",
        "exchangeId": exchange_id,
        "userId": user["userId"],
        "name": user["name"],
        "email": user["email"],
        "role": "organiser",
        "joinedAt": now,
    }
    invite = {
        "PK": f"INVITE#{invite_code}",
        "SK": "META",
        "exchangeId": exchange_id,
        "createdAt": now,
    }

    table = _table()
    table.put_item(Item=meta)
    table.put_item(Item=membership)
    table.put_item(Item=invite)

    return 201, {"exchange": _serialize_exchange(meta, "organiser")}


def _join_exchange_record(exchange_id: str, user: dict[str, str]) -> dict[str, Any]:
    meta = _get_exchange_meta(exchange_id)
    if meta.get("status") == "completed":
        raise AppError("EXCHANGE_COMPLETED", "This exchange has already concluded.", 409)
    if meta.get("status") != "open":
        raise AppError("EXCHANGE_CLOSED", "This exchange is no longer accepting new participants.", 409)

    existing = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"MEMBER#{user['userId']}"}).get("Item")
    if existing:
        raise AppError("ALREADY_JOINED", "You are already part of this exchange.", 409)

    members = _list_members(exchange_id)
    if len(members) >= int(meta.get("maxParticipants", 30)):
        raise AppError("EXCHANGE_FULL", "This exchange has reached its participant limit.", 409)

    now = _now_iso()
    membership = {
        "PK": f"EXCHANGE#{exchange_id}",
        "SK": f"MEMBER#{user['userId']}",
        "GSI1PK": f"USER#{user['userId']}",
        "GSI1SK": f"EXCHANGE#{exchange_id}",
        "exchangeId": exchange_id,
        "userId": user["userId"],
        "name": user["name"],
        "email": user["email"],
        "role": "participant",
        "joinedAt": now,
    }
    _table().put_item(Item=membership)
    return {"exchange": _serialize_exchange(meta, "participant")}


def _handle_draw(exchange_id: str, user: dict[str, str]) -> dict[str, Any]:
    _require_organiser(exchange_id, user["userId"])
    meta = _get_exchange_meta(exchange_id)
    if meta.get("status") == "drawn":
        raise AppError("ALREADY_DRAWN", "Assignments have already been sealed for this exchange.", 409)
    if meta.get("status") == "completed":
        raise AppError("EXCHANGE_COMPLETED", "This exchange has already concluded.", 409)

    members = _list_members(exchange_id)
    participant_ids = [m["userId"] for m in members]
    excl_item = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": "EXCLUSIONS"}).get("Item")
    exclusions = [(e["giverId"], e["receiverId"]) for e in (excl_item or {}).get("rules", [])]

    assignments = generate_assignments(participant_ids, exclusions)
    now = _now_iso()
    table = _table()

    with table.batch_writer() as batch:
        for giver_id, receiver_id in assignments.items():
            gift_id = uuid.uuid4().hex[:12]
            batch.put_item(
                Item={
                    "PK": f"EXCHANGE#{exchange_id}",
                    "SK": f"ASSIGN#{giver_id}",
                    "exchangeId": exchange_id,
                    "giverId": giver_id,
                    "receiverId": receiver_id,
                    "giftId": gift_id,
                    "revealed": False,
                    "createdAt": now,
                }
            )
            batch.put_item(
                Item={
                    "PK": f"GIFT#{gift_id}",
                    "SK": "META",
                    "GSI1PK": f"EXCHANGE#{exchange_id}",
                    "GSI1SK": f"GIFT#{giver_id}",
                    "giftId": gift_id,
                    "exchangeId": exchange_id,
                    "giverId": giver_id,
                    "status": "planning",
                    "updatedAt": now,
                }
            )

    table.update_item(
        Key={"PK": f"EXCHANGE#{exchange_id}", "SK": "META"},
        UpdateExpression="SET #s = :drawn, drawnAt = :now",
        ExpressionAttributeNames={"#s": "status"},
        ExpressionAttributeValues={":drawn": "drawn", ":now": now},
    )

    return {"status": "drawn", "drawnAt": now, "participantCount": len(participant_ids)}


def _handle_my_assignment(exchange_id: str, user: dict[str, str]) -> dict[str, Any]:
    _require_member(exchange_id, user["userId"])
    table = _table()
    assign = table.get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"ASSIGN#{user['userId']}"}).get("Item")
    if not assign:
        return {"assignment": None}

    receiver_id = assign["receiverId"]
    receiver = table.get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"MEMBER#{receiver_id}"}).get("Item") or {}
    wishlist = table.get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"WISH#{receiver_id}"}).get("Item") or {}
    gift = table.get_item(Key={"PK": f"GIFT#{assign['giftId']}", "SK": "META"}).get("Item") or {}

    if not assign.get("revealed"):
        table.update_item(
            Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"ASSIGN#{user['userId']}"},
            UpdateExpression="SET revealed = :t",
            ExpressionAttributeValues={":t": True},
        )

    return {
        "assignment": {
            "receiverName": receiver.get("name", "Fellow Guest"),
            "receiverWishlist": wishlist.get("items", []),
            "giftId": assign["giftId"],
            "giftStatus": gift.get("status", "planning"),
            "updatedAt": gift.get("updatedAt"),
        }
    }


def _handle_save_wishlist(exchange_id: str, user: dict[str, str], body: dict[str, Any]) -> dict[str, Any]:
    _require_member(exchange_id, user["userId"])
    raw_items = body.get("items", [])
    if not isinstance(raw_items, list):
        raise AppError("VALIDATION_ERROR", "Please provide a valid list of wishes.", 400)
    if len(raw_items) > 20:
        raise AppError("VALIDATION_ERROR", "You may save up to 20 wishes per exchange.", 400)

    cleaned = []
    for entry in raw_items:
        if not isinstance(entry, dict):
            continue
        title = require_text(entry.get("title"), "title", "wish title", 120)
        note = str(entry.get("note", "")).strip()[:280]
        url_raw = str(entry.get("url", "")).strip()
        url = validate_https_url(url_raw, field="url") if url_raw else ""
        cleaned.append(
            {
                "id": str(entry.get("id") or uuid.uuid4().hex[:8]),
                "title": title,
                "note": note,
                "url": url,
            }
        )

    now = _now_iso()
    _table().put_item(
        Item={
            "PK": f"EXCHANGE#{exchange_id}",
            "SK": f"WISH#{user['userId']}",
            "exchangeId": exchange_id,
            "userId": user["userId"],
            "items": cleaned,
            "updatedAt": now,
        }
    )
    return {"items": cleaned, "updatedAt": now}


def lambda_handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    origin = _pick_origin(event)
    request_id = event.get("requestContext", {}).get("requestId")
    method = event.get("requestContext", {}).get("http", {}).get("method", "GET").upper()
    path = event.get("rawPath", "/")
    # Strip stage prefix if present.
    stage = event.get("requestContext", {}).get("stage")
    if stage and path.startswith(f"/{stage}/"):
        path = path[len(stage) + 1 :]
    params = event.get("pathParameters") or {}
    query = event.get("queryStringParameters") or {}

    if method == "OPTIONS":
        return make_response(204, {}, origin=origin)

    try:
        user = _get_user(event)

        if path == "/exchanges" and method == "GET":
            return make_response(200, _handle_list_exchanges(user), origin=origin)

        if path == "/exchanges" and method == "POST":
            status, data = _handle_create_exchange(user, _parse_body(event))
            return make_response(status, data, origin=origin)

        if path == "/exchanges/join-by-code" and method == "POST":
            code = validate_invite_code(_parse_body(event).get("inviteCode"))
            invite = _table().get_item(Key={"PK": f"INVITE#{code}", "SK": "META"}).get("Item")
            if not invite:
                raise AppError("INVALID_INVITE", "No exchange matches that invitation code.", 404)
            return make_response(200, _join_exchange_record(invite["exchangeId"], user), origin=origin)

        exchange_id = params.get("exchangeId")
        if exchange_id:
            if path.endswith(f"/exchanges/{exchange_id}") and method == "GET":
                member = _require_member(exchange_id, user["userId"])
                meta = _get_exchange_meta(exchange_id)
                return make_response(200, {"exchange": _serialize_exchange(meta, member["role"])}, origin=origin)

            if path.endswith("/join") and method == "POST":
                return make_response(200, _join_exchange_record(exchange_id, user), origin=origin)

            if path.endswith("/participants") and method == "GET":
                _require_member(exchange_id, user["userId"])
                members = _list_members(exchange_id)
                return make_response(
                    200,
                    {
                        "participants": [
                            {
                                "userId": m["userId"],
                                "name": m["name"],
                                "role": m["role"],
                                "joinedAt": m["joinedAt"],
                            }
                            for m in members
                        ]
                    },
                    origin=origin,
                )

            if path.endswith("/exclusions") and method == "PUT":
                _require_organiser(exchange_id, user["userId"])
                body = _parse_body(event)
                rules = body.get("rules", [])
                if not isinstance(rules, list):
                    raise AppError("VALIDATION_ERROR", "Please provide valid exclusion rules.", 400)
                cleaned = [
                    {"giverId": str(r["giverId"]), "receiverId": str(r["receiverId"])}
                    for r in rules
                    if isinstance(r, dict) and r.get("giverId") and r.get("receiverId")
                ]
                _table().put_item(
                    Item={"PK": f"EXCHANGE#{exchange_id}", "SK": "EXCLUSIONS", "rules": cleaned, "updatedAt": _now_iso()}
                )
                return make_response(200, {"rules": cleaned}, origin=origin)

            if path.endswith("/draw") and method == "POST":
                return make_response(200, _handle_draw(exchange_id, user), origin=origin)

            if path.endswith("/my-assignment") and method == "GET":
                return make_response(200, _handle_my_assignment(exchange_id, user), origin=origin)

            if path.endswith("/wishlist") and method == "GET":
                _require_member(exchange_id, user["userId"])
                item = _table().get_item(Key={"PK": f"EXCHANGE#{exchange_id}", "SK": f"WISH#{user['userId']}"}).get("Item")
                return make_response(200, {"items": (item or {}).get("items", [])}, origin=origin)

            if path.endswith("/wishlist") and method == "POST":
                return make_response(200, _handle_save_wishlist(exchange_id, user, _parse_body(event)), origin=origin)

        if path == "/messages" and method == "GET":
            ex_id = require_text(query.get("exchangeId"), "exchangeId", "exchange", 40)
            _require_member(ex_id, user["userId"])
            resp = _table().query(
                KeyConditionExpression=Key("PK").eq(f"EXCHANGE#{ex_id}") & Key("SK").begins_with("MSG#")
            )
            messages = []
            for m in resp.get("Items", []):
                if m.get("recipientId") == user["userId"]:
                    messages.append({"id": m["msgId"], "direction": "received", "body": m["body"], "sentAt": m["sentAt"]})
                elif m.get("senderId") == user["userId"]:
                    messages.append({"id": m["msgId"], "direction": "sent", "body": m["body"], "sentAt": m["sentAt"]})
            return make_response(200, {"messages": messages}, origin=origin)

        if path == "/messages" and method == "POST":
            body = _parse_body(event)
            ex_id = require_text(body.get("exchangeId"), "exchangeId", "exchange", 40)
            _require_member(ex_id, user["userId"])
            assign = _table().get_item(Key={"PK": f"EXCHANGE#{ex_id}", "SK": f"ASSIGN#{user['userId']}"}).get("Item")
            if not assign:
                raise AppError("NO_ASSIGNMENT", "Anonymous notes unlock after matching is complete.", 409)
            text = require_text(body.get("body"), "body", "message", 600)
            now = _now_iso()
            msg_id = uuid.uuid4().hex[:10]
            _table().put_item(
                Item={
                    "PK": f"EXCHANGE#{ex_id}",
                    "SK": f"MSG#{now}#{msg_id}",
                    "msgId": msg_id,
                    "senderId": user["userId"],
                    "recipientId": assign["receiverId"],
                    "body": text,
                    "sentAt": now,
                }
            )
            return make_response(201, {"message": {"id": msg_id, "direction": "sent", "body": text, "sentAt": now}}, origin=origin)

        if path == "/dedications" and method == "GET":
            ex_id = require_text(query.get("exchangeId"), "exchangeId", "exchange", 40)
            _require_member(ex_id, user["userId"])
            resp = _table().query(
                KeyConditionExpression=Key("PK").eq(f"EXCHANGE#{ex_id}") & Key("SK").begins_with("SONG#")
            )
            songs = [
                {
                    "id": s["songId"],
                    "title": s["title"],
                    "artist": s.get("artist", ""),
                    "url": s["url"],
                    "provider": s["provider"],
                    "note": s.get("note", ""),
                    "isMine": s["senderId"] == user["userId"],
                    "createdAt": s["createdAt"],
                }
                for s in resp.get("Items", [])
                if s["senderId"] == user["userId"] or s.get("recipientId") == user["userId"]
            ]
            return make_response(200, {"dedications": songs}, origin=origin)

        if path == "/dedications" and method == "POST":
            body = _parse_body(event)
            ex_id = require_text(body.get("exchangeId"), "exchangeId", "exchange", 40)
            _require_member(ex_id, user["userId"])
            existing = _table().get_item(Key={"PK": f"EXCHANGE#{ex_id}", "SK": f"SONG#{user['userId']}"}).get("Item")
            if existing:
                raise AppError("DEDICATION_EXISTS", "You have already sealed a song dedication for this exchange.", 409)
            assign = _table().get_item(Key={"PK": f"EXCHANGE#{ex_id}", "SK": f"ASSIGN#{user['userId']}"}).get("Item")
            if not assign:
                raise AppError("NO_ASSIGNMENT", "Song dedications unlock after matching is complete.", 409)
            title = require_text(body.get("title"), "title", "song title", 120)
            artist = str(body.get("artist", "")).strip()[:120]
            note = str(body.get("note", "")).strip()[:280]
            song_url, provider = validate_song_url(body.get("songUrl"))
            now = _now_iso()
            song_id = uuid.uuid4().hex[:10]
            _table().put_item(
                Item={
                    "PK": f"EXCHANGE#{ex_id}",
                    "SK": f"SONG#{user['userId']}",
                    "songId": song_id,
                    "senderId": user["userId"],
                    "recipientId": assign["receiverId"],
                    "title": title,
                    "artist": artist,
                    "url": song_url,
                    "provider": provider,
                    "note": note,
                    "createdAt": now,
                }
            )
            return make_response(
                201,
                {
                    "dedication": {
                        "id": song_id,
                        "title": title,
                        "artist": artist,
                        "url": song_url,
                        "provider": provider,
                        "note": note,
                        "isMine": True,
                        "createdAt": now,
                    }
                },
                origin=origin,
            )

        gift_id = params.get("giftId")
        if gift_id and path.endswith("/status") and method == "PATCH":
            gift = _table().get_item(Key={"PK": f"GIFT#{gift_id}", "SK": "META"}).get("Item")
            if not gift:
                raise AppError("NOT_FOUND", "We couldn't find that gift record.", 404)
            if gift.get("giverId") != user["userId"]:
                raise AppError("FORBIDDEN", "Only the assigned Santa can update this gift's progress.", 403)
            meta = _get_exchange_meta(gift["exchangeId"])
            if meta.get("status") == "completed":
                raise AppError("EXCHANGE_COMPLETED", "This exchange has already concluded.", 409)
            target = require_text(_parse_body(event).get("status"), "status", "gift status", 24).lower()
            validate_gift_transition(gift.get("status", "planning"), target)
            now = _now_iso()
            _table().update_item(
                Key={"PK": f"GIFT#{gift_id}", "SK": "META"},
                UpdateExpression="SET #s = :s, updatedAt = :now",
                ExpressionAttributeNames={"#s": "status"},
                ExpressionAttributeValues={":s": target, ":now": now},
            )
            return make_response(200, {"giftId": gift_id, "status": target, "updatedAt": now}, origin=origin)

        return error_response(AppError("NOT_FOUND", "That destination does not exist.", 404), origin=origin, request_id=request_id)
    except AppError as err:
        return error_response(err, origin=origin, request_id=request_id)
    except Exception as exc:
        return unexpected_error_response(exc, origin=origin, request_id=request_id)
