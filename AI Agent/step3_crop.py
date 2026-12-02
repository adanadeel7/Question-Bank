from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

from PIL import Image


def denormalize_box(
    ymin: int,
    xmin: int,
    ymax: int,
    xmax: int,
    width: int,
    height: int,
    pad_px: int = 16,
) -> tuple[int, int, int, int]:
    """
    Convert Gemini's [ymin, xmin, ymax, xmax] (0..1000) into Pillow's
    (left, top, right, bottom) pixel box, with safety padding clamped to bounds.
    """
    left = max(0, int((xmin / 1000.0) * width) - pad_px)
    top = max(0, int((ymin / 1000.0) * height) - pad_px)
    right = min(width, int((xmax / 1000.0) * width) + pad_px)
    bottom = min(height, int((ymax / 1000.0) * height) + pad_px)
    return (left, top, right, bottom)


def stitch_vertically(images: list[Image.Image], gap_px: int = 24) -> Image.Image:
    """Stack one or more cropped slices top-to-bottom on a clean white canvas."""
    if len(images) == 1:
        return images[0]

    canvas_width = max(img.width for img in images)
    canvas_height = sum(img.height for img in images) + gap_px * (len(images) - 1)
    canvas = Image.new("RGB", (canvas_width, canvas_height), color=(255, 255, 255))

    y_offset = 0
    for img in images:
        canvas.paste(img, (0, y_offset))
        y_offset += img.height + gap_px

    return canvas


def crop_from_detections(
    detections_json: str | Path,
    pad_px: int = 16,
    gap_px: int = 24,
) -> Path:
    """Read detections.json, crop + stitch each question, and write manifest.json."""
    det_path = Path(detections_json).resolve()
    data = json.loads(det_path.read_text(encoding="utf-8"))

    out_dir = det_path.parent / "questions"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Group all detected regions by question_number in page order
    grouped: dict[int, list[dict]] = defaultdict(list)
    for page_entry in data["pages"]:
        image_path = Path(page_entry["image_path"])
        page_num = page_entry["page_number"]
        regions = page_entry["detection"].get("regions", [])

        for region in regions:
            qnum = int(region["question_number"])
            grouped[qnum].append(
                {
                    "page_number": page_num,
                    "image_path": image_path,
                    "region": region,
                }
            )

    manifest_items = []
    for qnum in sorted(grouped.keys()):
        parts = grouped[qnum]
        crops: list[Image.Image] = []
        pages_used: list[int] = []
        total_marks = 0
        text_chunks: list[str] = []
        topic = parts[0]["region"]["topic"]

        for part in parts:
            img = Image.open(part["image_path"]).convert("RGB")
            r = part["region"]
            box = denormalize_box(
                ymin=r["ymin"],
                xmin=r["xmin"],
                ymax=r["ymax"],
                xmax=r["xmax"],
                width=img.width,
                height=img.height,
                pad_px=pad_px,
            )
            # Skip degenerate boxes just in case
            if box[2] <= box[0] or box[3] <= box[1]:
                continue

            crops.append(img.crop(box))
            if part["page_number"] not in pages_used:
                pages_used.append(part["page_number"])
            total_marks += int(r.get("marks_on_this_page", 0))
            chunk = str(r.get("extracted_text", "")).strip()
            if chunk:
                text_chunks.append(chunk)

        if not crops:
            continue

        final_img = stitch_vertically(crops, gap_px=gap_px)
        out_file = out_dir / f"q{qnum:02d}.png"
        final_img.save(out_file, format="PNG", optimize=True)

        manifest_items.append(
            {
                "question_number": qnum,
                "topic": topic,
                "marks": max(1, total_marks),
                "text": "\n\n".join(text_chunks) or f"Question {qnum}",
                "pages": pages_used,
                "image_path": str(out_file),
                "width": final_img.width,
                "height": final_img.height,
            }
        )
        print(
            f"  Saved {out_file.name}: {final_img.width}x{final_img.height}px | "
            f"{len(crops)} slice(s) | pages {pages_used} | {topic} | {total_marks} marks"
        )

    manifest_path = out_dir / "manifest.json"
    manifest_payload = {
        "metadata": data.get("metadata"),
        "source_detections": str(det_path),
        "questions": manifest_items,
    }
    manifest_path.write_text(json.dumps(manifest_payload, indent=2), encoding="utf-8")
    print(f"\nCropped {len(manifest_items)} questions -> {manifest_path}")
    return manifest_path


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python step3_crop.py <path-to-detections.json>")
        sys.exit(1)

    crop_from_detections(sys.argv[1])
