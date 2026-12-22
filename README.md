# KLH Academic Rules Assistant (GENesis AI 1.0)

A Retrieval-Augmented Generation (RAG) web portal that answers student questions strictly from `Problem 1 KLH_Document.pdf` (KLEF Y25 B.Tech. AI & Data Science Academic Rules & Regulations) with section and page citations.

## Features
- **Table-Aware PDF Ingestion:** Extracts both body text and Markdown tables (`pdfplumber`) into `170` chunks (`126` text, `44` table) with `section_name`, `page_number`, `pdf_page`, and `content_type` metadata.
- **Hybrid Retrieval:** Combines cosine similarity over persisted vectors (`chroma/`) with lexical keyword/number overlap re-ranking (`0.65` vector / `0.35` lexical).
- **Strict Grounding & Citations:** Enforces context-only answers with `(Section: ..., Page: ...)` citations and refuses out-of-scope questions with `"This information is not available in KLH_Document.pdf."`.
- **Multi-Provider LLM Failover:** Supports GitHub Models (`gpt-4o-mini`), Groq, Gemini, OpenRouter, and automatic offline fallback to local **Ollama (`qwen2.5:3b`)**.
- **Streamlit Web Portal:** Interactive chat UI, 10 quick-test sidebar buttons, and expandable Retrieved Sources cards.

## Setup Instructions

1. **Create & activate virtual environment (Windows PowerShell):**
   ```powershell
   cd E:\Projects\GenesisAi
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. **Configure `.env`:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Add your `GITHUB_TOKEN` (or `GROQ_API_KEY` / `OPENROUTER_API_KEY`) to `.env`.
   *Offline mode:* If cloud endpoints are unavailable or rate-limited, the app automatically falls back to local Ollama (`ollama serve` with `qwen2.5:3b` on `http://localhost:11434/v1`).

3. **Ingest the PDF (already persisted in `chroma/`):**
   ```powershell
   .\.venv\Scripts\python.exe src\ingest.py
   ```

4. **Run the 10-Query + Out-of-Scope Evaluation:**
   ```powershell
   .\.venv\Scripts\python.exe src\eval_queries.py
   ```

5. **Launch the Streamlit Web Portal:**
   ```powershell
   .\.venv\Scripts\streamlit.exe run src\app.py
   ```
