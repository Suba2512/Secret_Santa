"""Constraint-respecting Secret Santa assignment solver.

Uses randomized backtracking so every valid derangement respecting all exclusion
rules has a chance to be selected, and fails cleanly when rules are impossible.
"""

from __future__ import annotations

import random

from errors import AppError


def generate_assignments(
    participant_ids: list[str],
    exclusions: list[tuple[str, str]],
    seed: int | None = None,
) -> dict[str, str]:
    """Return {giver_id: receiver_id} or raise AppError if no valid matching exists."""
    unique_ids = list(dict.fromkeys(participant_ids))
    if len(unique_ids) < 3:
        raise AppError(
            "NOT_ENOUGH_PARTICIPANTS",
            "At least three participants are needed to weave a Secret Santa circle.",
            409,
        )

    blocked: dict[str, set[str]] = {pid: {pid} for pid in unique_ids}
    for giver, receiver in exclusions:
        if giver in blocked and receiver in blocked:
            blocked[giver].add(receiver)

    rng = random.Random(seed)
    candidates: dict[str, list[str]] = {
        pid: [r for r in unique_ids if r not in blocked[pid]]
        for pid in unique_ids
    }

    for pid, allowed in candidates.items():
        if not allowed:
            raise AppError(
                "IMPOSSIBLE_EXCLUSIONS",
                "Those matching restrictions leave at least one guest without anyone to gift. Adjust an exclusion and try again.",
                409,
            )

    # Order givers with fewest options first (MRV heuristic) for fast solving.
    order = sorted(unique_ids, key=lambda pid: (len(candidates[pid]), rng.random()))
    for pid in order:
        rng.shuffle(candidates[pid])

    assignment: dict[str, str] = {}
    used_receivers: set[str] = set()

    def backtrack(index: int) -> bool:
        if index == len(order):
            return True
        giver = order[index]
        for receiver in candidates[giver]:
            if receiver in used_receivers:
                continue
            assignment[giver] = receiver
            used_receivers.add(receiver)
            if backtrack(index + 1):
                return True
            del assignment[giver]
            used_receivers.remove(receiver)
        return False

    if not backtrack(0):
        raise AppError(
            "IMPOSSIBLE_EXCLUSIONS",
            "No valid Secret Santa circle exists with the current exclusions. Relax one or more restrictions and try again.",
            409,
        )

    return assignment
