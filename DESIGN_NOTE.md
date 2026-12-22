# Design Note — KLH Academic Rules Assistant (RAG)

## 1. Document Ingestion & Table-Aware Chunking (`src/ingest.py`)
- **PDF & Table Extraction:** `Problem 1 KLH_Document.pdf` (28 pages) stores key rules inside tables—including the College of Engineering `60% / 40%` Semester-In vs. Semester-End weightage and `40%` pass threshold (Page 13 / PDF p. 12), the Absolute & Relative Grading tables (Page 16 / PDF p. 15), and the Academic Flexibilities matrix (Page 5 / PDF p. 4). Plain text extraction scrambles table columns, so we use `pdfplumber` to extract page text and structured tables separately, converting every table into clean **Markdown rows**.
- **Rich Chunk Metadata:** Each of the **170 indexed chunks** (`126` `text`, `44` `table`) stores `section_name`, `page_number` (printed document page, falling back to PDF page index), `pdf_page`, and `content_type` (`text` or `table`), with a `[Section: ... | Page: ... | Type: ...]` header prepended to the chunk text.
- **Chunking:** Paragraph- and line-boundary splitting (`chunk_size = 850` chars, `overlap = 150` chars) preserves rule continuity while keeping Markdown tables intact.

## 2. Vector Store & Hybrid Retrieval (`src/ingest.py`, `src/rag.py`)
- **Persistence:** Chunks and normalized vectors are persisted locally in `chroma/` (`chunks.json`, `vectors.npz`, `index_meta.json`). `ingest.py` attempts GitHub Models `text-embedding-3-small` first and automatically falls back to local **TF-IDF dense vectors** when cloud embeddings are unavailable.
- **Hybrid Re-Ranking:** Pure semantic similarity can under-rank exact numeric thresholds (`78%`, `72%`, `20` vs. `40` credits). `retrieve()` scores every chunk using `0.65 * cosine_similarity + 0.35 * lexical_overlap` (excluding stopwords) and passes the top `k = 4` passages to the LLM.

## 3. Grounded Prompting & Multi-Provider Failover (`src/rag.py`)
- **Strict Grounding:** `temperature = 0.0` with a system prompt enforcing: (1) answer **only** from retrieved passages, (2) cite `(Section: <section_name>, Page: <page_number>)` for every fact, and (3) reply `"This information is not available in KLH_Document.pdf."` for out-of-scope questions.
- **LLM Failover Chain:** Tries `GitHub Models` (`gpt-4o-mini`) -> `Groq` -> `Google AI Studio` -> `OpenRouter` -> local `Ollama` (`qwen2.5:3b` on `http://localhost:11434/v1`), ensuring zero-downtime offline demo readiness.
