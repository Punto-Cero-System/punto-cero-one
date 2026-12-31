"""Regression tests for intentionally empty personal workspace panels."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from routes.workspace_routes import _normalize, _validate_incoming, default_workspace


@pytest.mark.parametrize("panel", ["left", "center", "right"])
def test_empty_panel_is_preserved(panel):
    doc = default_workspace()
    doc["panels"][panel] = []
    assert _normalize(_validate_incoming(doc))["panels"][panel] == []


def test_all_empty_panels_are_preserved():
    panels = {"left": [], "center": [], "right": []}
    assert _normalize({"panels": panels})["panels"] == panels


@pytest.mark.parametrize("panel", ["left", "center", "right"])
def test_missing_panel_uses_default(panel):
    doc = default_workspace()
    del doc["panels"][panel]
    assert _normalize(doc)["panels"][panel] == default_workspace()["panels"][panel]


@pytest.mark.parametrize("invalid", [None, "invalid", 123, {}])
def test_invalid_panel_uses_default(invalid):
    assert _normalize({"panels": {"left": invalid}})["panels"]["left"] == default_workspace()["panels"]["left"]


def test_custom_panel_order_is_preserved():
    assert _normalize({"panels": {"left": ["second", "first"]}})["panels"]["left"] == ["second", "first"]
