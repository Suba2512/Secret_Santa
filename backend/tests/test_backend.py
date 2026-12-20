"""Unit tests for Secret Santa, Sorted backend domain logic."""

from __future__ import annotations

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from errors import AppError
from matching import generate_assignments
from validation import (
    validate_budget,
    validate_email,
    validate_gift_transition,
    validate_invite_code,
    validate_song_url,
)


class MatchingTests(unittest.TestCase):
    def test_valid_circle_respects_exclusions(self) -> None:
        ids = ["a", "b", "c", "d"]
        exclusions = [("a", "b"), ("b", "c")]
        result = generate_assignments(ids, exclusions, seed=42)
        self.assertEqual(set(result.keys()), set(ids))
        self.assertEqual(set(result.values()), set(ids))
        for g, r in result.items():
            self.assertNotEqual(g, r)
        for g, r in exclusions:
            self.assertNotEqual(result[g], r)

    def test_requires_three_participants(self) -> None:
        with self.assertRaises(AppError) as ctx:
            generate_assignments(["a", "b"], [])
        self.assertEqual(ctx.exception.code, "NOT_ENOUGH_PARTICIPANTS")

    def test_detects_impossible_exclusions(self) -> None:
        with self.assertRaises(AppError) as ctx:
            generate_assignments(["a", "b", "c"], [("a", "b"), ("a", "c")])
        self.assertEqual(ctx.exception.code, "IMPOSSIBLE_EXCLUSIONS")


class ValidationTests(unittest.TestCase):
    def test_email_and_budget(self) -> None:
        self.assertEqual(validate_email("Clara@North.org"), "clara@north.org")
        self.assertEqual(validate_budget("1500"), 1500.0)
        with self.assertRaises(AppError):
            validate_budget(-5)

    def test_invite_code(self) -> None:
        self.assertEqual(validate_invite_code(" ab-12cd "), "AB12CD")
        with self.assertRaises(AppError):
            validate_invite_code("!")

    def test_song_url_provider_detection(self) -> None:
        url, provider = validate_song_url("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC")
        self.assertEqual(provider, "Spotify")
        self.assertTrue(url.startswith("https://"))
        with self.assertRaises(AppError):
            validate_song_url("https://example.com/song.mp3")

    def test_gift_transitions(self) -> None:
        validate_gift_transition("planning", "acquired")
        validate_gift_transition("acquired", "wrapped")
        with self.assertRaises(AppError):
            validate_gift_transition("planning", "delivered")


if __name__ == "__main__":
    unittest.main()
