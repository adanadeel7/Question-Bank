from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import requests
from dotenv import load_dotenv


def load_agent_env() -> None:
    agent_env = Path(__file__).parent / ".env"
    if agent_env.exists():
        load_dotenv(agent_env)


def login_as_admin(api_url: str, email: str, password: str) -> str:
    """Authenticate against POST /auth/login and return the Bearer accessToken."""
    resp = requests.post(
        f"{api_url.rstrip('/')}/auth/login",
        json={"email": email, "password": password},
        timeout=20,
    )
    if not resp.ok:
        raise RuntimeError(f"Admin login failed ({resp.status_code}): {resp.text}")

    data = resp.json()
    role = data.get("user", {}).get("role")
    if role != "admin":
        raise RuntimeError(f"Logged in user '{email}' has role='{role}', expected 'admin'.")
    return data["accessToken"]


def upload_matched_questions(
    qp_manifest_path: str | Path,
    ms_manifest_path: str | Path,
    dry_run: bool = False,
) -> dict[str, int]:
    """Match QP and MS manifests by question_number and POST each pair to /admin/questions."""
    load_agent_env()

    qp_data = json.loads(Path(qp_manifest_path).read_text(encoding="utf-8"))
    ms_data = json.loads(Path(ms_manifest_path).read_text(encoding="utf-8"))

    meta = qp_data.get("metadata")
    if not meta:
        raise ValueError(
            "QP manifest is missing parsed Cambridge metadata. "
            "Ensure the PDF filename follows e.g. 9709_s26_qp_11.pdf."
        )

    ms_by_qnum = {int(item["question_number"]): item for item in ms_data["questions"]}

    api_url = os.getenv("API_URL", "http://localhost:8000").rstrip("/")
    if not api_url.startswith("https://") and not (
        api_url.startswith("http://localhost") or api_url.startswith("http://127.0.0.1")
    ):
        raise ValueError(
            f"Refusing to send admin credentials over plaintext HTTP to remote host: {api_url}. Use https://."
        )
    token: str | None = None
    if not dry_run:
        email = os.getenv("ADMIN_EMAIL")
        password = os.getenv("ADMIN_PASSWORD")
        if not email or not password:
            raise RuntimeError("ADMIN_EMAIL and ADMIN_PASSWORD must be set in AI Agent/.env")
        token = login_as_admin(api_url, email, password)

    uploaded = 0
    skipped = 0
    failed = 0

    for q in qp_data["questions"]:
        qnum = int(q["question_number"])
        ms_item = ms_by_qnum.get(qnum)
        if not ms_item:
            print(f"  [SKIP] Q{qnum}: no matching marking scheme crop found.")
            skipped += 1
            continue

        qp_img_path = Path(q["image_path"])
        ms_img_path = Path(ms_item["image_path"])

        form_fields = {
            "subject": str(meta["subject"]),
            "code": str(meta["code"]),
            "paper": str(meta.get("paper_number", 1)),
            "year": str(meta["year"]),
            "session": str(meta["session"]),
            "variant": str(meta["variant"]),
            "question_number": str(qnum),
            "topic": str(q["topic"]),
            "marks": str(q["marks"]),
            "text": str(q["text"]),
        }

        if dry_run:
            print(
                f"  [DRY-RUN] Q{qnum}: {form_fields['code']} P{form_fields['variant']} "
                f"{form_fields['session']} {form_fields['year']} | {form_fields['topic']} | "
                f"{form_fields['marks']}m | QP={qp_img_path.name} + MS={ms_img_path.name}"
            )
            uploaded += 1
            continue

        with qp_img_path.open("rb") as qp_file, ms_img_path.open("rb") as ms_file:
            resp = requests.post(
                f"{api_url}/admin/questions",
                headers={"Authorization": f"Bearer {token}"},
                data=form_fields,
                files={
                    "content": (qp_img_path.name, qp_file, "image/png"),
                    "marking_scheme": (ms_img_path.name, ms_file, "image/png"),
                },
                timeout=60,
            )

        if resp.status_code == 201:
            created_id = resp.json().get("question", {}).get("_id", "?")
            print(f"  [OK] Q{qnum} uploaded as draft (id={created_id}, state=tagged)")
            uploaded += 1
        elif resp.status_code == 409:
            print(f"  [SKIP-DUP] Q{qnum} already exists in backend.")
            skipped += 1
        else:
            print(f"  [FAIL] Q{qnum} ({resp.status_code}): {resp.text}")
            failed += 1

    print(f"\nSummary: {uploaded} uploaded, {skipped} skipped, {failed} failed.")
    return {"uploaded": uploaded, "skipped": skipped, "failed": failed}


def upload_mcq_questions(
    qp_manifest_path: str | Path,
    answer_key: dict[int, str],
    dry_run: bool = False,
) -> dict[str, int]:
    """Upload Paper 1 MCQ crops with their parsed A/B/C/D correctOption to /admin/questions."""
    load_agent_env()

    qp_data = json.loads(Path(qp_manifest_path).read_text(encoding="utf-8"))
    meta = qp_data.get("metadata")
    if not meta:
        raise ValueError("QP manifest is missing parsed Cambridge metadata.")

    api_url = os.getenv("API_URL", "http://localhost:8000").rstrip("/")
    if not api_url.startswith("https://") and not (
        api_url.startswith("http://localhost") or api_url.startswith("http://127.0.0.1")
    ):
        raise ValueError(
            f"Refusing to send admin credentials over plaintext HTTP to remote host: {api_url}. Use https://."
        )
    token: str | None = None
    if not dry_run:
        email = os.getenv("ADMIN_EMAIL")
        password = os.getenv("ADMIN_PASSWORD")
        if not email or not password:
            raise RuntimeError("ADMIN_EMAIL and ADMIN_PASSWORD must be set in AI Agent/.env")
        token = login_as_admin(api_url, email, password)

    uploaded = 0
    skipped = 0
    failed = 0

    for q in qp_data["questions"]:
        qnum = int(q["question_number"])
        correct = answer_key.get(qnum)
        if not correct:
            print(f"  [SKIP] Q{qnum}: no MCQ answer key entry found.")
            skipped += 1
            continue

        qp_img_path = Path(q["image_path"])
        form_fields = {
            "subject": str(meta["subject"]),
            "code": str(meta["code"]),
            "paper": str(meta.get("paper_number", 1)),
            "year": str(meta["year"]),
            "session": str(meta["session"]),
            "variant": str(meta["variant"]),
            "question_number": str(qnum),
            "questionType": "mcq",
            "correctOption": correct,
            "topic": str(q["topic"]),
            "marks": "1",
            "text": str(q["text"]),
        }

        if dry_run:
            print(
                f"  [DRY-RUN MCQ] Q{qnum}: {form_fields['code']} P{form_fields['paper']}V{form_fields['variant']} "
                f"{form_fields['session']} {form_fields['year']} | {form_fields['topic']} | Answer={correct} | {qp_img_path.name}"
            )
            uploaded += 1
            continue

        with qp_img_path.open("rb") as qp_file:
            resp = requests.post(
                f"{api_url}/admin/questions",
                headers={"Authorization": f"Bearer {token}"},
                data=form_fields,
                files={"content": (qp_img_path.name, qp_file, "image/png")},
                timeout=60,
            )

        if resp.status_code == 201:
            created_id = resp.json().get("question", {}).get("_id", "?")
            print(f"  [OK MCQ] Q{qnum} uploaded (id={created_id}, answer={correct}, state=tagged)")
            uploaded += 1
        elif resp.status_code == 409:
            print(f"  [SKIP-DUP MCQ] Q{qnum} already exists in backend.")
            skipped += 1
        else:
            print(f"  [FAIL MCQ] Q{qnum} ({resp.status_code}): {resp.text}")
            failed += 1

    print(f"\nSummary (MCQ): {uploaded} uploaded, {skipped} skipped, {failed} failed.")
    return {"uploaded": uploaded, "skipped": skipped, "failed": failed}


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    is_dry_run = "--dry-run" in sys.argv[1:]

    if len(args) < 2:
        print("Usage: python step4_upload.py <qp_manifest.json> <ms_manifest.json> [--dry-run]")
        sys.exit(1)

    upload_matched_questions(args[0], args[1], dry_run=is_dry_run)
