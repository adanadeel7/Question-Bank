from __future__ import annotations

import json
import sys
import traceback
from pathlib import Path

from mcq_parser import is_mcq_paper, parse_mcq_answer_key
from step1_render import parse_cambridge_filename
from step2_detect import detect_paper
from step3_crop import crop_from_detections
from step4_upload import upload_matched_questions, upload_mcq_questions


def load_uploaded_set(state_file: Path) -> set[str]:
    if not state_file.exists():
        return set()
    return set(json.loads(state_file.read_text(encoding="utf-8")))


def save_uploaded_set(state_file: Path, uploaded: set[str]) -> None:
    state_file.parent.mkdir(parents=True, exist_ok=True)
    state_file.write_text(json.dumps(sorted(uploaded), indent=2), encoding="utf-8")


def find_pairs(folder: Path) -> list[tuple[Path, Path]]:
    pairs: list[tuple[Path, Path]] = []
    for qp in sorted(folder.glob("*_qp_*.pdf")):
        ms_name = qp.name.replace("_qp_", "_ms_")
        ms = qp.with_name(ms_name)
        if ms.exists():
            pairs.append((qp, ms))
        else:
            print(f"[WARN] Skipping {qp.name}: matching {ms_name} not found.")
    return pairs


def run_batch(folder_path: str | Path, model: str = "gemini-3.5-flash-lite") -> None:
    folder = Path(folder_path).resolve()
    out_root = Path(__file__).parent / "output"
    state_file = out_root / "uploaded_papers.json"
    uploaded = load_uploaded_set(state_file)

    pairs = find_pairs(folder)
    pending = [(qp, ms) for qp, ms in pairs if qp.stem not in uploaded]

    print(f"Found {len(pairs)} matched QP+MS pairs ({len(uploaded)} already uploaded, {len(pending)} to process).\n")

    total_uploaded = 0
    failed_papers: list[str] = []

    for idx, (qp, ms) in enumerate(pending, start=1):
        print(f"============================================================")
        print(f"[{idx}/{len(pending)}] Processing {qp.name} + {ms.name}")
        print(f"============================================================")
        try:
            qp_manifest = out_root / qp.stem / "questions" / "manifest.json"
            if not qp_manifest.exists():
                qp_det = detect_paper(qp, model=model)
                qp_manifest = crop_from_detections(qp_det)
            else:
                print(f"  [cache] Using existing {qp_manifest}")

            meta = parse_cambridge_filename(qp)
            if meta and is_mcq_paper(meta.code, meta.paper_number):
                answer_key = parse_mcq_answer_key(ms)
                print(f"  [mcq] Parsed {len(answer_key)} answers from {ms.name} (0 Gemini calls)")
                stats = upload_mcq_questions(qp_manifest, answer_key, dry_run=False)
            else:
                ms_manifest = out_root / ms.stem / "questions" / "manifest.json"
                if not ms_manifest.exists():
                    ms_det = detect_paper(ms, model=model)
                    ms_manifest = crop_from_detections(ms_det)
                else:
                    print(f"  [cache] Using existing {ms_manifest}")

                stats = upload_matched_questions(qp_manifest, ms_manifest, dry_run=False)
            total_uploaded += stats["uploaded"]

            if stats["failed"] == 0 and stats["uploaded"] > 0:
                uploaded.add(qp.stem)
                save_uploaded_set(state_file, uploaded)
                print(f"  [DONE] Marked {qp.stem} as uploaded.\n")
            else:
                failed_papers.append(qp.stem)
                print(f"  [PARTIAL] {qp.stem} had {stats['failed']} failures; not marking complete.\n")
        except Exception as err:
            failed_papers.append(qp.stem)
            print(f"  [ERROR] Failed on {qp.name}: {err}")
            traceback.print_exc()

    print("============================================================")
    print(f"Batch complete! Uploaded {total_uploaded} new draft questions.")
    if failed_papers:
        print(f"Papers with errors (re-run batch_run.py to retry): {failed_papers}")
    print("============================================================")


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) >= 2 else str(Path(__file__).parent / "sample_papers")
    run_batch(target)
