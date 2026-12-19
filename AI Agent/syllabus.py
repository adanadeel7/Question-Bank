"""
Shared Cambridge A-Level syllabus catalog for the AI Agent.
Reads directly from Server/src/config/syllabus.json (single source of truth).
"""

from __future__ import annotations

import json
from pathlib import Path

_SYLLABUS_JSON = Path(__file__).resolve().parent.parent / "Server" / "src" / "config" / "syllabus.json"

with _SYLLABUS_JSON.open("r", encoding="utf-8") as _f:
    _RAW_SUBJECTS: list[dict] = json.load(_f)

SYLLABUS_TOPICS: dict[tuple[int, int], tuple[str, list[str]]] = {}
SUBJECT_NAMES: dict[int, str] = {}

for _subj in _RAW_SUBJECTS:
    _code = int(_subj["code"])
    _name = str(_subj["name"])
    SUBJECT_NAMES[_code] = _name
    for _p in _subj["papers"]:
        _paper_num = int(_p["paper"])
        _label = f"{_name} {_code} {_p['name']}"
        _slugs = [str(t["value"]) for t in _p["topics"]]
        SYLLABUS_TOPICS[(_code, _paper_num)] = (_label, _slugs)


def get_component_syllabus(code: int, paper: int) -> tuple[str, list[str]]:
    if (code, paper) in SYLLABUS_TOPICS:
        return SYLLABUS_TOPICS[(code, paper)]
    return SYLLABUS_TOPICS[(9709, 1)]
