from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from google import genai
from google.genai import types
from PIL import Image
from pydantic import BaseModel, Field, create_model

from step1_render import RenderedPage, render_pdf_to_pages
from syllabus import get_component_syllabus


def build_detection_models(allowed_topics: list[str]) -> type[BaseModel]:
    """Dynamically construct a Pydantic schema locked to this component's exact topic enum."""
    topic_literal = Literal[tuple(allowed_topics)]  # type: ignore[valid-type]

    region_model = create_model(
        "DetectedQuestionRegion",
        question_number=(int, Field(description="The main exam question number (e.g. 1, 2, 3... NOT sub-parts like (a) or (i)).")),
        is_continuation=(bool, Field(description="True if this region is a continuation of a question started on a previous page.")),
        ymin=(int, Field(ge=0, le=1000, description="Top edge of the question (0 to 1000).")),
        xmin=(int, Field(ge=0, le=1000, description="Left edge of the question (0 to 1000).")),
        ymax=(int, Field(ge=0, le=1000, description="Bottom edge of the question (0 to 1000), EXCLUDING blank dotted answer lines below the question.")),
        xmax=(int, Field(ge=0, le=1000, description="Right edge of the question (0 to 1000), INCLUDING the [marks] bracket on the right.")),
        marks_on_this_page=(int, Field(ge=0, description="Sum of marks shown in square brackets like [3] or [4] inside this region on this page.")),
        topic=(topic_literal, Field(description="Primary syllabus topic for this question from the allowed enum.")),
        extracted_text=(str, Field(description="Short plain-ASCII summary of the question stem (max 200 characters, NO special Unicode or LaTeX symbols).")),
    )

    page_model = create_model(
        "PageDetectionResult",
        has_questions=(bool, Field(description="False if the page has no exam questions (e.g. only blank answer lines or instructions).")),
        regions=(list[region_model], Field(default_factory=list, description="All question regions on this page in top-to-bottom order.")),  # type: ignore[valid-type]
    )
    return page_model


def build_system_prompt(component_title: str, paper_type: str) -> str:
    if paper_type == "ms":
        return f"""You are an expert Cambridge A-Level {component_title} marking scheme parser.
Given an image of ONE page from an official marking scheme PDF:
1. Ignore generic intro pages ("Generic Marking Principles", "Mark Scheme Notes", "Abbreviations") by returning has_questions=false, regions=[].
2. For table pages showing marking scheme answers (columns: Question | Answer | Marks | Guidance), locate every main question number (e.g. 1, 2, 3... grouping sub-parts like 1(a), 1(b) under question_number=1).
3. Return tight bounding boxes [ymin, xmin, ymax, xmax] on a 0-1000 normalized grid covering the full width of the table rows belonging to that question_number.
4. Set topic to the best matching syllabus topic from the allowed enum and put a brief plain-ASCII summary in extracted_text."""

    return f"""You are an expert Cambridge A-Level {component_title} exam parser.
Given an image of ONE page from a past paper:
1. Locate every exam question (or continuation of a question from the previous page) visible on this page.
2. Return tight bounding boxes [ymin, xmin, ymax, xmax] on a 0-1000 normalized grid.
   - INCLUDE the question number on the left, all text, equations, diagrams/graphs/tables, and the [marks] brackets on the right.
   - EXCLUDE page headers, page numbers, copyright footers, and ALL empty dotted student answer lines (both between parts and below the last part).
   - Whenever a question has sub-parts separated by dotted answer lines (for example (a)(i), (a)(ii), (b)), ALWAYS return a separate tight region (with the SAME question_number) for each printed part so NO dotted lines are included inside any box. Step 3 will automatically stitch all regions with the same question_number together cleanly!
3. Assign the single best syllabus topic from the allowed enum.
4. Ignore pages that contain only blank dotted lines (return has_questions=false, regions=[])."""


class RateLimiter:
    """Simple pacing limiter to stay safely under Gemini free-tier RPM."""

    def __init__(self, min_interval_seconds: float = 4.5) -> None:
        self.min_interval = min_interval_seconds
        self._last_call = 0.0

    def wait(self) -> None:
        elapsed = time.monotonic() - self._last_call
        if elapsed < self.min_interval:
            sleep_for = self.min_interval - elapsed
            print(f"    [rate-limit] waiting {sleep_for:.1f}s...")
            time.sleep(sleep_for)
        self._last_call = time.monotonic()


def get_gemini_client() -> genai.Client:
    agent_env = Path(__file__).parent / ".env"
    server_env = Path(__file__).parent.parent / "Server" / ".env"
    if agent_env.exists():
        load_dotenv(agent_env)
    elif server_env.exists():
        load_dotenv(server_env)

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY not found. Copy 'AI Agent/.env.example' to 'AI Agent/.env' and add your key."
        )
    return genai.Client(api_key=api_key)


def detect_page(
    client: genai.Client,
    page: RenderedPage,
    limiter: RateLimiter,
    response_schema: type[BaseModel],
    system_prompt: str,
    model: str = "gemini-3.5-flash-lite",
    previous_question_number: int | None = None,
    paper_type: str = "qp",
) -> BaseModel:
    """Call Gemini Vision on a single rendered page with retries on 429/503."""
    img = Image.open(page.image_path)
    context_hint = (
        f"Context: This is page {page.page_number} of a {paper_type.upper()} PDF. "
        + (
            f"The previous page ended on Question {previous_question_number}."
            if previous_question_number is not None
            else "This is the first content page."
        )
    )

    for attempt in range(1, 4):
        limiter.wait()
        temp = 0.0 if attempt == 1 else 0.25
        try:
            response = client.models.generate_content(
                model=model,
                contents=[context_hint, img],
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=response_schema,
                    temperature=temp,
                    max_output_tokens=8192 if paper_type == "ms" else 2048,
                ),
            )
            return response_schema.model_validate_json(response.text)
        except Exception as err:
            err_str = str(err)
            if ("429" in err_str or "503" in err_str or "UNAVAILABLE" in err_str) and attempt < 3:
                backoff = 15 * attempt
                print(f"    [transient {('429' if '429' in err_str else '503')}] retrying in {backoff}s (attempt {attempt}/3)...")
                time.sleep(backoff)
                continue
            if attempt < 3 and ("json_invalid" in err_str or "EOF" in err_str or "ValidationError" in type(err).__name__):
                print(f"    [truncated/malformed JSON] retrying with temperature=0.25 (attempt {attempt}/3)...")
                continue
            raise

    raise RuntimeError(f"Failed to detect page {page.page_number} after retries")


def detect_paper(
    pdf_path: str | Path,
    model: str = "gemini-3.5-flash-lite",
    max_pages: int | None = None,
) -> Path:
    """Run Step 1 + Step 2 on a PDF and checkpoint results to detections.json."""
    meta, pages = render_pdf_to_pages(pdf_path)
    active_pages = [p for p in pages if not p.skipped_reason]
    if max_pages is not None:
        active_pages = active_pages[:max_pages]

    client = get_gemini_client()
    limiter = RateLimiter(min_interval_seconds=4.5)

    out_root = Path(__file__).parent / "output" / Path(pdf_path).stem
    checkpoint_path = out_root / "detections.json"

    all_pages_output = []
    last_qnum: int | None = None

    paper_type = meta.paper_type if meta else "qp"
    code = meta.code if meta else 9709
    paper_num = meta.paper_number if meta else 1
    component_title, allowed_topics = get_component_syllabus(code, paper_num)
    response_schema = build_detection_models(allowed_topics)
    system_prompt = build_system_prompt(component_title, paper_type)

    print(f"Analyzing {len(active_pages)} {paper_type.upper()} pages ({component_title}) with {model}...")
    for page in active_pages:
        print(f"  -> Page {page.page_number} ({page.image_path.name})...")
        result = detect_page(
            client=client,
            page=page,
            limiter=limiter,
            response_schema=response_schema,
            system_prompt=system_prompt,
            model=model,
            previous_question_number=last_qnum,
            paper_type=paper_type,
        )
        if result.regions:
            last_qnum = result.regions[-1].question_number
            summary = ", ".join(
                f"Q{r.question_number} ({r.topic}, {r.marks_on_this_page}m)"
                for r in result.regions
            )
            print(f"     Found: {summary}")
        else:
            print("     Found: no questions (blank/continuation lines only)")

        all_pages_output.append(
            {
                "page_number": page.page_number,
                "image_path": str(page.image_path),
                "width": page.width,
                "height": page.height,
                "detection": result.model_dump(),
            }
        )

        # Incremental checkpoint after every page so progress is never lost
        payload = {
            "pdf_path": str(Path(pdf_path).resolve()),
            "metadata": meta.__dict__ if meta else None,
            "model": model,
            "pages": all_pages_output,
        }
        checkpoint_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"\nSaved checkpoint: {checkpoint_path}")
    return checkpoint_path


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python step2_detect.py <path-to-pdf> [max_pages]")
        sys.exit(1)

    pdf_arg = sys.argv[1]
    limit = int(sys.argv[2]) if len(sys.argv) >= 3 else None
    detect_paper(pdf_arg, max_pages=limit)
