"""
Full AI Past-Paper Agent Pipeline (Steps 1 -> 2 -> 3 -> 4).

Examples:
    # Extract question screenshots only (no upload):
    .venv\\Scripts\\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf

    # Test on first 3 pages only (fast & cheap):
    .venv\\Scripts\\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf --max-pages 3

    # Full QP + MS extraction and dry-run upload preview:
    .venv\\Scripts\\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf --ms sample_papers/9709_s26_ms_11.pdf --upload --dry-run

    # Full QP + MS extraction and live upload to /admin/queue:
    .venv\\Scripts\\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf --ms sample_papers/9709_s26_ms_11.pdf --upload
"""

from __future__ import annotations

import argparse
from pathlib import Path

from mcq_parser import is_mcq_paper, parse_mcq_answer_key
from step1_render import parse_cambridge_filename
from step2_detect import detect_paper
from step3_crop import crop_from_detections
from step4_upload import upload_matched_questions, upload_mcq_questions


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract and upload Cambridge past-paper questions.")
    parser.add_argument("qp_pdf", help="Path to the Question Paper PDF (e.g. 9709_s26_qp_11.pdf)")
    parser.add_argument("--ms", dest="ms_pdf", default=None, help="Optional path to the Marking Scheme PDF")
    parser.add_argument("--model", default="gemini-3.5-flash-lite", help="Gemini model name (default: gemini-3.5-flash-lite)")
    parser.add_argument("--max-pages", type=int, default=None, help="Limit number of pages processed (great for testing)")
    parser.add_argument("--upload", action="store_true", help="Upload matched QP+MS drafts to POST /admin/questions")
    parser.add_argument("--dry-run", action="store_true", help="Preview upload payloads without calling the backend")
    args = parser.parse_args()

    print("=== Question Paper: Render + Detect + Crop ===")
    qp_detections = detect_paper(args.qp_pdf, model=args.model, max_pages=args.max_pages)
    qp_manifest = crop_from_detections(qp_detections)

    meta = parse_cambridge_filename(Path(args.qp_pdf))
    mcq_mode = bool(meta and is_mcq_paper(meta.code, meta.paper_number))

    if mcq_mode:
        if args.upload:
            if not args.ms_pdf:
                raise SystemExit("Error: --upload for MCQ papers requires --ms <ms.pdf> to parse the A/B/C/D answer key.")
            print("\n=== Parsing Paper 1 MCQ Answer Key (0 Gemini calls) ===")
            answer_key = parse_mcq_answer_key(args.ms_pdf)
            print(f"Parsed {len(answer_key)} answers from {Path(args.ms_pdf).name}")
            print("\n=== Uploading MCQ Drafts to Admin Ingestion Queue ===")
            upload_mcq_questions(qp_manifest, answer_key, dry_run=args.dry_run)
        return

    ms_manifest: Path | None = None
    if args.ms_pdf:
        print("\n=== Marking Scheme: Render + Detect + Crop ===")
        ms_detections = detect_paper(args.ms_pdf, model=args.model, max_pages=args.max_pages)
        ms_manifest = crop_from_detections(ms_detections)

    if args.upload:
        if not ms_manifest:
            raise SystemExit("Error: --upload requires --ms <marking_scheme.pdf> so both images are attached.")
        print("\n=== Uploading Drafts to Admin Ingestion Queue ===")
        upload_matched_questions(qp_manifest, ms_manifest, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
