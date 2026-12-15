

from __future__ import annotations

import re
import sys
from dataclasses import dataclass
from pathlib import Path

import pymupdf


SESSION_MAP = {
    "s": "May/June",
    "w": "Oct/Nov",
    "m": "Feb/Mar",
}

SUBJECT_MAP = {
    9709: "Mathematics",
    9702: "Physics",
    9701: "Chemistry",
    9618: "Computer Science",
    9609: "Business",
    9231: "Further Mathematics",
}


@dataclass
class PaperMetadata:
    subject: str
    code: int
    session: str
    year: int
    paper_type: str  
    paper_number: int
    variant: int


@dataclass
class RenderedPage:
    page_number: int 
    image_path: Path
    width: int
    height: int
    raw_text: str
    skipped_reason: str | None = None


def parse_cambridge_filename(pdf_path: Path) -> PaperMetadata | None:
    """
    Parse standard CAIE filenames like:
      9709_s23_qp_11.pdf  -> code=9709, May/June 2023, qp, Paper 1, Variant 1
      9709_w22_ms_12.pdf  -> code=9709, Oct/Nov 2022, ms, Paper 1, Variant 2
    """
    match = re.match(
        r"^(?P<code>\d{4})_(?P<sess>[swm])(?P<yr>\d{2})_(?P<ptype>qp|ms)_(?P<pv>\d{2})$",
        pdf_path.stem.lower(),
    )
    if not match:
        return None

    code = int(match.group("code"))
    session = SESSION_MAP[match.group("sess")]
    year = 2000 + int(match.group("yr"))
    paper_type = match.group("ptype")
    pv = match.group("pv")
    paper_number = int(pv[0])
    variant = int(pv[1])

    return PaperMetadata(
        subject=SUBJECT_MAP.get(code, f"Subject {code}"),
        code=code,
        session=session,
        year=year,
        paper_type=paper_type,
        paper_number=paper_number,
        variant=variant,
    )


def detect_skip_reason(page_number: int, text: str, paper_type: str) -> str | None:
    """Skip cover sheets, formula/blank pages, and generic MS intro pages."""
    upper = text.upper()
    if "BLANK PAGE" in upper:
        return "blank page"
    if page_number == 1 and paper_type == "qp" and "INSTRUCTIONS" in upper:
        return "cover page"
    if "ADDITIONAL PAGE" in upper and len(text.strip()) < 300:
        return "additional blank page"
    if paper_type == "ms":
        has_ms_table = "QUESTION" in upper and "ANSWER" in upper and "MARKS" in upper
        if not has_ms_table and (
            page_number == 1
            or "GENERIC MARKING PRINCIPLES" in upper
            or "MARK SCHEME NOTES" in upper
            or "SPECIFIC MARKING PRINCIPLES" in upper
            or "ABBREVIATIONS" in upper
        ):
            return "ms intro/notes page"
    return None


def render_pdf_to_pages(
    pdf_path: str | Path,
    output_dir: str | Path | None = None,
    dpi: int = 200,
) -> tuple[PaperMetadata | None, list[RenderedPage]]:
    """Render every useful page of a PDF to PNG and return metadata + page list."""
    pdf_file = Path(pdf_path).resolve()
    if not pdf_file.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_file}")

    meta = parse_cambridge_filename(pdf_file)
    paper_type = meta.paper_type if meta else "qp"

    out_root = Path(output_dir) if output_dir else Path(__file__).parent / "output" / pdf_file.stem
    pages_dir = out_root / "pages"
    pages_dir.mkdir(parents=True, exist_ok=True)

    zoom = dpi / 72.0
    matrix = pymupdf.Matrix(zoom, zoom)

    rendered: list[RenderedPage] = []
    with pymupdf.open(pdf_file) as doc:
        for idx, page in enumerate(doc, start=1):
            raw_text = page.get_text("text")
            skip_reason = detect_skip_reason(idx, raw_text, paper_type)

            image_path = pages_dir / f"page_{idx:03d}.png"
            if skip_reason:
                rendered.append(
                    RenderedPage(
                        page_number=idx,
                        image_path=image_path,
                        width=0,
                        height=0,
                        raw_text=raw_text,
                        skipped_reason=skip_reason,
                    )
                )
                continue

            pix = page.get_pixmap(matrix=matrix, alpha=False)
            pix.save(str(image_path))
            rendered.append(
                RenderedPage(
                    page_number=idx,
                    image_path=image_path,
                    width=pix.width,
                    height=pix.height,
                    raw_text=raw_text,
                )
            )

    return meta, rendered


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python step1_render.py <path-to-past-paper.pdf>")
        sys.exit(1)

    pdf_arg = sys.argv[1]
    metadata, pages = render_pdf_to_pages(pdf_arg)

    if metadata:
        print(
            f"Parsed paper: {metadata.subject} {metadata.code} | "
            f"{metadata.session} {metadata.year} | Paper {metadata.paper_number} "
            f"Variant {metadata.variant} ({metadata.paper_type.upper()})"
        )
    else:
        print("Filename did not match standard CAIE pattern (e.g. 9709_s23_qp_11.pdf).")

    kept = [p for p in pages if not p.skipped_reason]
    skipped = [p for p in pages if p.skipped_reason]
    print(f"Total pages: {len(pages)} | Rendered: {len(kept)} | Skipped: {len(skipped)}")
    for p in pages:
        if p.skipped_reason:
            print(f"  Page {p.page_number:2d}: SKIPPED ({p.skipped_reason})")
        else:
            print(f"  Page {p.page_number:2d}: {p.image_path.name} ({p.width}x{p.height}px)")
