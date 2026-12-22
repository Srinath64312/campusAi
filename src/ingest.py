"""Ingest Problem 1 KLH_Document.pdf (text + Markdown tables) into a local vector store.

Uses GitHub Models embeddings (`text-embedding-3-small`) with automatic fallback
to a local TF-IDF dense vectorization if rate-limited or offline.
"""

from __future__ import annotations

import json
import math
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np
import pdfplumber
from dotenv import load_dotenv
from openai import OpenAI

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PDF_PATH = PROJECT_ROOT / "Problem 1 KLH_Document.pdf"
STORE_DIR = PROJECT_ROOT / "chroma"
CHUNKS_PATH = STORE_DIR / "chunks.json"
VECTORS_PATH = STORE_DIR / "vectors.npz"
INDEX_META_PATH = STORE_DIR / "index_meta.json"

load_dotenv(dotenv_path=PROJECT_ROOT / ".env")
if not os.getenv("GITHUB_TOKEN"):
    load_dotenv(dotenv_path=Path(r"D:\free-llm-hub\.env"))

GITHUB_BASE_URL = "https://models.inference.ai.azure.com"
GITHUB_EMBEDDING_MODEL = os.getenv("GITHUB_EMBEDDING_MODEL", "text-embedding-3-small")

KNOWN_SECTIONS = [
    "Program Educational Objectives",
    "Program Outcomes & Program Specific Outcomes",
    "Program Rules & Regulations",
    "Admission Eligibility Criteria",
    "Program Structure and Curriculum",
    "Academic Flexibilities",
    "Program Add-ons",
    "Registration Process",
    "Summer Term Registration",
    "Course Categories",
    "Requirements for the award of Degree",
    "Multiple Entry and Exit System",
    "Branch Transfer",
    "Academic Bank of Credits",
    "Award of Class",
    "Award of Medals",
    "Course Flexibilities",
    "Attendance calculation in a course",
    "Attendance requirements leading to promotion",
    "Attendance-based marks",
    "Attendance waiver",
    "Compensatory (Extra) attendance policy",
    "Course-based promotion and detention policy",
    "Eligibility for appearing Sem-End Examination",
    "Assessment & Evaluation",
    "Semester-In Evaluation",
    "Semester-End Evaluation",
    "Absence in Assessment and Examination",
    "Make-up Exams",
    "Remedial Exams",
    "Remedial Classes Policy",
    "Assessment of Project/Research based Courses",
    "Grading Process",
    "Course handout",
    "Betterment",
    "Supplementary",
    "Revaluation",
    "Credit Transfer",
    "Semester Promotion policy",
    "Counselling procedure",
    "Mentor-Mentee allocation",
    "Academic Counselling Board",
    "Rustication policy",
    "Malpractice penalty policy",
    "Plagiarism Penalty Policy",
    "Terminology",
    "FAQs",
]


def _clean_cell(cell: str | None) -> str:
    if not cell:
        return ""
    return re.sub(r"\s+", " ", cell).strip()


def table_to_markdown(table: list[list[str | None]]) -> str:
    """Convert a pdfplumber table into a clean Markdown table."""
    rows = [[_clean_cell(c) for c in row] for row in table if any(_clean_cell(c) for c in row)]
    if not rows:
        return ""
    col_count = max(len(r) for r in rows)
    normalized = [r + [""] * (col_count - len(r)) for r in rows]
    header = "| " + " | ".join(normalized[0]) + " |"
    sep = "| " + " | ".join(["---"] * col_count) + " |"
    body = ["| " + " | ".join(r) + " |" for r in normalized[1:]]
    return "\n".join([header, sep, *body])


def detect_page_number(text: str, pdf_page: int) -> int:
    """Extract printed document page number from top header, fallback to pdf_page."""
    first_line = text.splitlines()[0].strip() if text.splitlines() else ""
    m = re.search(r"\b(\d{1,2})\s*$", first_line)
    if m:
        return int(m.group(1))
    return pdf_page


def detect_sections_on_page(text: str, current_section: str) -> tuple[str, str]:
    """Return (primary_section_for_page, last_section_seen)."""
    found: list[str] = []
    lower_text = text.lower()
    for sec in KNOWN_SECTIONS:
        if sec.lower() in lower_text:
            found.append(sec)
    if found:
        return ", ".join(found[:3]), found[-1]
    return current_section, current_section


def chunk_text(text: str, chunk_size: int = 850, overlap: int = 150) -> list[str]:
    """Split text on paragraph/line boundaries while keeping chunks compact."""
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    chunks: list[str] = []
    current = ""

    for para in paragraphs:
        if len(current) + len(para) + 2 <= chunk_size:
            current = f"{current}\n\n{para}".strip()
        else:
            if current:
                chunks.append(current)
            if len(para) <= chunk_size:
                current = para
            else:
                lines = para.splitlines()
                buf = ""
                for line in lines:
                    if len(buf) + len(line) + 1 <= chunk_size:
                        buf = f"{buf}\n{line}".strip()
                    else:
                        if buf:
                            chunks.append(buf)
                        buf = line
                current = buf

    if current:
        chunks.append(current)

    if overlap > 0 and len(chunks) > 1:
        with_overlap = [chunks[0]]
        for idx in range(1, len(chunks)):
            tail = chunks[idx - 1][-overlap:]
            with_overlap.append(f"...{tail}\n{chunks[idx]}")
        return with_overlap
    return chunks


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def build_tfidf_matrix(texts: list[str]) -> tuple[np.ndarray, dict[str, Any]]:
    """Build normalized TF-IDF matrix as a fast, zero-dependency local fallback."""
    doc_tokens = [_tokenize(t) for t in texts]
    df: Counter[str] = Counter()
    for toks in doc_tokens:
        df.update(set(toks))

    vocab = sorted(df.keys())
    vocab_idx = {term: i for i, term in enumerate(vocab)}
    n_docs = len(texts)
    idf = {term: math.log((1 + n_docs) / (1 + df[term])) + 1.0 for term in vocab}

    mat = np.zeros((n_docs, len(vocab)), dtype=np.float32)
    for row_i, toks in enumerate(doc_tokens):
        tf = Counter(toks)
        for term, cnt in tf.items():
            mat[row_i, vocab_idx[term]] = (1.0 + math.log(cnt)) * idf[term]
        norm = np.linalg.norm(mat[row_i])
        if norm > 0:
            mat[row_i] /= norm

    return mat, {"vocab": vocab, "idf": idf}


def embed_texts_github(texts: list[str], api_key: str, model: str) -> np.ndarray:
    """Embed texts via GitHub Models OpenAI-compatible embeddings endpoint."""
    client = OpenAI(api_key=api_key, base_url=GITHUB_BASE_URL, timeout=30.0)
    vectors: list[list[float]] = []
    batch_size = 32
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]
        resp = client.embeddings.create(model=model, input=batch)
        vectors.extend([item.embedding for item in resp.data])
    mat = np.array(vectors, dtype=np.float32)
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms


def build_index() -> int:
    """Parse KLH_Document.pdf (text + tables) and persist vector store in chroma/."""
    if not PDF_PATH.exists():
        raise FileNotFoundError(f"PDF not found: {PDF_PATH}")

    STORE_DIR.mkdir(parents=True, exist_ok=True)
    chunks: list[dict[str, Any]] = []
    current_section = "Program Rules & Regulations"

    with pdfplumber.open(PDF_PATH) as pdf:
        for pdf_idx, page in enumerate(pdf.pages, start=1):
            raw_text = (page.extract_text() or "").strip()
            page_number = detect_page_number(raw_text, pdf_idx)
            page_section, current_section = detect_sections_on_page(raw_text, current_section)

            if raw_text:
                for c_idx, chunk in enumerate(chunk_text(raw_text), start=1):
                    prefix = (
                        f"[Section: {page_section} | Page: {page_number} (PDF p. {pdf_idx}) | Type: text]\n"
                    )
                    chunks.append(
                        {
                            "id": f"pdf{pdf_idx}_text_{c_idx}",
                            "text": prefix + chunk,
                            "metadata": {
                                "section_name": page_section,
                                "page_number": page_number,
                                "pdf_page": pdf_idx,
                                "content_type": "text",
                            },
                        }
                    )

            tables = page.extract_tables() or []
            for t_idx, table in enumerate(tables, start=1):
                md_table = table_to_markdown(table)
                if not md_table:
                    continue
                prefix = (
                    f"[Section: {page_section} | Page: {page_number} (PDF p. {pdf_idx}) | Type: table]\n"
                )
                chunks.append(
                    {
                        "id": f"pdf{pdf_idx}_table_{t_idx}",
                        "text": prefix + md_table,
                        "metadata": {
                            "section_name": page_section,
                            "page_number": page_number,
                            "pdf_page": pdf_idx,
                            "content_type": "table",
                        },
                    }
                )

            # PDF page 15 (Doc p. 16) stores Absolute & Relative Grading tables as embedded images
            if pdf_idx == 15:
                grading_tables_md = (
                    "### (i) Absolute Grading\n"
                    "| Performance | Letter Grade | Grade Point | Percentage of marks |\n"
                    "| --- | --- | --- | --- |\n"
                    "| Outstanding | O | 10 | 90 - 100 |\n"
                    "| Excellent | A+ | 9 | 80 - 89 |\n"
                    "| Very Good | A | 8 | 70 - 79 |\n"
                    "| Good | B+ | 7 | 60 - 69 |\n"
                    "| Above Average | B | 6 | 50 - 59 |\n"
                    "| Average | C | 5 | 46 - 49 |\n"
                    "| Pass | P | 4 | 40 - 45 |\n"
                    "| Fail | F | 0 | 0 - 39 |\n"
                    "| Absent | AB | 0 | Absent |\n\n"
                    "### (ii) Relative Grading\n"
                    "| Letter Grade | Grade Point | Grade Calculation |\n"
                    "| --- | --- | --- |\n"
                    "| O | 10 | total marks >= 90% and total marks >= mean + 1.50*sigma |\n"
                    "| A+ | 9 | mean + 0.50*sigma <= total marks < mean + 1.50*sigma |\n"
                    "| A | 8 | mean <= total marks < mean + 0.50*sigma |\n"
                    "| B+ | 7 | mean - 0.50*sigma <= total marks < mean |\n"
                    "| B | 6 | mean - 1.00*sigma <= total marks < mean - 0.50*sigma |\n"
                    "| C | 5 | mean - 1.25*sigma <= total marks < mean - 1.00*sigma |\n"
                    "| P | 4 | mean - 1.50*sigma <= total marks < mean - 1.25*sigma or >= 40 |\n"
                    "| F | 0 | total marks < mean - 1.50*sigma or total marks <= 39 |\n"
                    "| AB | 0 | Absent |"
                )
                prefix = (
                    f"[Section: {page_section} | Page: {page_number} (PDF p. {pdf_idx}) | Type: table]\n"
                )
                chunks.append(
                    {
                        "id": "pdf15_image_tables",
                        "text": prefix + grading_tables_md,
                        "metadata": {
                            "section_name": page_section,
                            "page_number": page_number,
                            "pdf_page": pdf_idx,
                            "content_type": "table",
                        },
                    }
                )

    texts = [c["text"] for c in chunks]
    api_key = os.getenv("GITHUB_TOKEN", "").strip()
    backend_tag = "local:tfidf"
    extra_meta: dict[str, Any] = {}

    if api_key and not api_key.startswith("your_"):
        try:
            matrix = embed_texts_github(texts, api_key=api_key, model=GITHUB_EMBEDDING_MODEL)
            backend_tag = f"github:{GITHUB_EMBEDDING_MODEL}"
            print(f"[ingest] Embedded {len(chunks)} chunks via GitHub Models ({GITHUB_EMBEDDING_MODEL})")
        except Exception as exc:
            print(
                f"[ingest] GitHub Models embeddings unavailable ({type(exc).__name__}); "
                "falling back to local TF-IDF vectors"
            )
            matrix, extra_meta = build_tfidf_matrix(texts)
    else:
        matrix, extra_meta = build_tfidf_matrix(texts)
        print(f"[ingest] Embedded {len(chunks)} chunks via local TF-IDF vectors")

    CHUNKS_PATH.write_text(json.dumps(chunks, indent=2, ensure_ascii=False), encoding="utf-8")
    np.savez_compressed(VECTORS_PATH, embeddings=matrix)
    INDEX_META_PATH.write_text(
        json.dumps(
            {
                "embedding_backend": backend_tag,
                "chunk_count": len(chunks),
                **extra_meta,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"[ingest] Saved {len(chunks)} chunks to {STORE_DIR}")
    return len(chunks)


if __name__ == "__main__":
    build_index()
