"""Grounded RAG retrieval and answer generation for KLH Academic Rules."""

from __future__ import annotations

import json
import math
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np
from dotenv import load_dotenv
from openai import OpenAI

from ingest import (
    CHUNKS_PATH,
    INDEX_META_PATH,
    VECTORS_PATH,
    embed_texts_github,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent

load_dotenv(dotenv_path=PROJECT_ROOT / ".env")
load_dotenv(dotenv_path=Path(r"D:\free-llm-hub\.env"), override=False)

DEFAULT_MODEL = os.getenv("GITHUB_MODEL", "gpt-4o-mini")
DEFAULT_EMBEDDING_MODEL = os.getenv("GITHUB_EMBEDDING_MODEL", "text-embedding-3-small")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

SYSTEM_PROMPT = """You are the KLH Academic Rules Assistant for Koneru Lakshmaiah Education Foundation (KLEF), Y25 B.Tech. AI & DS regulations.

STRICT RULES:
1. Answer ONLY using the provided context passages from KLH_Document.pdf. Do NOT use outside knowledge or guess.
2. Answer EVERY part of the user's question completely, including exact numbers, percentages, credit counts, fines, and Markdown table values (e.g., pass percentages, grade points, CGPA ranges).
3. Always cite the exact Section Name and Page Number(s) for every fact using the format: (Section: <section_name>, Page: <page_number>). Never omit the Page number.
4. If the provided context does NOT contain enough information to answer the question, reply:
   "This information is not available in KLH_Document.pdf."
"""

_store_cache: dict[str, Any] | None = None
_FAILED_BACKENDS: set[str] = set()
_ACTIVE_BACKEND_LOGGED: str | None = None


def load_store() -> dict[str, Any]:
    """Load chunks, normalized vectors, and index metadata from disk."""
    global _store_cache
    if _store_cache is not None:
        return _store_cache

    chunks = json.loads(CHUNKS_PATH.read_text(encoding="utf-8"))
    vectors = np.load(VECTORS_PATH)["embeddings"]
    meta = json.loads(INDEX_META_PATH.read_text(encoding="utf-8"))
    _store_cache = {"chunks": chunks, "vectors": vectors, "meta": meta}
    return _store_cache


def get_chunk_count() -> int:
    """Return total indexed chunks."""
    return len(load_store()["chunks"])


def _embed_query(query: str, meta: dict[str, Any]) -> np.ndarray:
    backend = meta.get("embedding_backend", "local:tfidf")
    if backend.startswith("github:"):
        model_name = backend.split(":", 1)[1] or DEFAULT_EMBEDDING_MODEL
        api_key = os.getenv("GITHUB_TOKEN", "").strip()
        return embed_texts_github([query], api_key=api_key, model=model_name)[0]

    vocab = meta["vocab"]
    idf = meta["idf"]
    vocab_idx = {term: i for i, term in enumerate(vocab)}
    toks = re.findall(r"[a-z0-9]+", query.lower())
    tf = Counter(toks)
    vec = np.zeros(len(vocab), dtype=np.float32)
    for term, cnt in tf.items():
        if term in vocab_idx:
            vec[vocab_idx[term]] = (1.0 + math.log(cnt)) * idf[term]
    norm = np.linalg.norm(vec)
    if norm > 0:
        vec /= norm
    return vec


def _keyword_score(query: str, text: str) -> float:
    """Lightweight lexical overlap bonus for numbers, synonyms, and domain keywords."""
    norm_q = query.lower().replace("unauthorised", "unauthorized").replace("regular semester", "credit load per semester")
    q_tokens = set(re.findall(r"[a-z0-9]+", norm_q))
    stopwords = {
        "what", "is", "the", "are", "for", "and", "in", "of", "to", "a", "an",
        "can", "i", "my", "how", "does", "it", "when", "who", "from", "which",
        "on", "do", "will", "get", "because", "needed", "write", "there",
        "under", "between", "difference", "what", "happens", "if",
    }
    q_terms = {t for t in q_tokens if t not in stopwords and len(t) > 1}
    if not q_terms:
        return 0.0
    t_lower = text.lower()
    hits = sum(1 for term in q_terms if term in t_lower)
    return hits / len(q_terms)


def retrieve(query: str, k: int = 4) -> list[dict[str, Any]]:
    """Hybrid retrieval: cosine similarity + lexical overlap + section-heading boost."""
    store = load_store()
    chunks = store["chunks"]
    vectors = store["vectors"]
    meta = store["meta"]

    q_vec = _embed_query(query, meta)
    sims = vectors @ q_vec

    scored: list[dict[str, Any]] = []
    for idx, chunk in enumerate(chunks):
        vec_sim = float(sims[idx])
        lex_sim = _keyword_score(query, chunk["text"])
        sec_sim = _keyword_score(query, chunk["metadata"]["section_name"])
        score = 0.55 * vec_sim + 0.30 * lex_sim + 0.15 * sec_sim
        scored.append(
            {
                "id": chunk["id"],
                "text": chunk["text"],
                "metadata": chunk["metadata"],
                "score": round(score, 4),
            }
        )

    scored.sort(key=lambda x: x["score"], reverse=True)
    selected: list[dict[str, Any]] = []
    page_counts: dict[int, int] = {}
    for item in scored:
        pg = int(item["metadata"].get("pdf_page", item["metadata"].get("page_number", 0)))
        if page_counts.get(pg, 0) >= 2:
            continue
        selected.append(item)
        page_counts[pg] = page_counts.get(pg, 0) + 1
        if len(selected) >= k:
            break
    return selected


def _candidate_backends() -> list[tuple[str, str, str, str]]:
    """Prioritize working cloud keys (.env), then GitHub Models, then local Ollama."""
    candidates: list[tuple[str, str, str, str]] = []

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if groq_key and not groq_key.startswith("your_"):
        candidates.append(("Groq (gpt-oss-120b)", "https://api.groq.com/openai/v1", groq_key, "openai/gpt-oss-120b"))
        candidates.append(("Groq (gpt-oss-20b)", "https://api.groq.com/openai/v1", groq_key, "openai/gpt-oss-20b"))

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key and not gemini_key.startswith("your_"):
        candidates.append(
            ("Google AI Studio", "https://generativelanguage.googleapis.com/v1beta/openai/", gemini_key, "gemini-3.8-flash")
        )

    or_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if or_key and not or_key.startswith("your_"):
        candidates.append(("OpenRouter", "https://openrouter.ai/api/v1", or_key, "google/gemma-4-31b-it:free"))

    gh_token = os.getenv("GITHUB_TOKEN", "").strip()
    if gh_token and not gh_token.startswith("your_"):
        gh_model = DEFAULT_MODEL if "/" in DEFAULT_MODEL else f"openai/{DEFAULT_MODEL}"
        candidates.append(
            ("GitHub Models", "https://models.github.ai/inference", gh_token, gh_model)
        )

    candidates.append(("Ollama (Local)", "http://localhost:11434/v1", "ollama", OLLAMA_MODEL))
    return candidates


def _call_llm(messages: list[dict[str, str]]) -> tuple[str, str]:
    """Call the first working OpenAI-compatible backend, failing over cleanly."""
    global _ACTIVE_BACKEND_LOGGED
    errors: list[str] = []

    for name, base_url, api_key, model in _candidate_backends():
        if name in _FAILED_BACKENDS:
            continue
        req_timeout = 180.0 if "Ollama" in name else 12.0
        try:
            client = OpenAI(api_key=api_key, base_url=base_url, timeout=req_timeout, max_retries=0)
            resp = client.chat.completions.create(
                model=model,
                temperature=0.0,
                max_tokens=1500,
                messages=messages,
            )
            if not hasattr(resp, "choices") or not resp.choices:
                _FAILED_BACKENDS.add(name)
                errors.append(f"{name}: non-JSON response")
                continue
            content = (resp.choices[0].message.content or "").strip()
            if not content:
                errors.append(f"{name}: empty response")
                continue
            label = f"{name} ({model})"
            if _ACTIVE_BACKEND_LOGGED != label:
                print(f"[rag] Active LLM backend: {label}")
                _ACTIVE_BACKEND_LOGGED = label
            return content, label
        except Exception as exc:
            err_name = type(exc).__name__
            if "Ollama" not in name and "RateLimit" not in err_name and "Timeout" not in err_name:
                _FAILED_BACKENDS.add(name)
            errors.append(f"{name}: {err_name}")

    raise RuntimeError("All LLM backends failed:\n" + "\n".join(f"  - {e}" for e in errors))


def answer_question(query: str, k: int = 4) -> dict[str, Any]:
    """Retrieve relevant passages and generate a strictly grounded answer."""
    sources = retrieve(query, k=k)
    context_blocks = []
    for idx, src in enumerate(sources, start=1):
        meta = src["metadata"]
        context_blocks.append(
            f"--- Passage {idx} (Section: {meta['section_name']} | "
            f"Page: {meta['page_number']} | Type: {meta['content_type']}) ---\n"
            f"{src['text']}"
        )
    context_text = "\n\n".join(context_blocks)

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {query}"},
    ]
    answer, used_model = _call_llm(messages)
    return {
        "query": query,
        "answer": answer,
        "sources": sources,
        "model": used_model,
    }


if __name__ == "__main__":
    out = answer_question("What is the minimum attendance needed for course promotion?")
    print(f"[{out['model']}]\n{out['answer']}")
