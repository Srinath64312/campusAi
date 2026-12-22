# GenesisAI — Problem 1: Academic Rules Assistant (RAG) Implementation Plan

## 1. Objective & Strict Rules
Build a local **Retrieval-Augmented Generation (RAG)** web portal in `E:\Projects\GenesisAi` that answers student questions **strictly** from `Problem 1 KLH_Document.pdf` (KLEF Y25 B.Tech. AI & DS Academic Rules & Regulations, 28 pages).

- **No hard-coded or pre-written answers.**
- **Strict grounding:** Answer *only* from retrieved chunks. If the document does not cover a question, reply: `"This information is not available in KLH_Document.pdf."`
- **Mandatory citations:** Every answer must cite the **Section Name** and **Page Number** (both Document Page and PDF Page, since PDF page `N` has printed header page `N + 1`).
- **Context safety for coding assistants:** Do NOT dump the entire PDF or large directories into chat. Work file-by-file.

---

## 2. Environment & LLM Setup
1. Copy `D:\free-llm-hub\.env.template` (where `GITHUB_TOKEN` is set) to `E:\Projects\GenesisAi\.env` (and `D:\free-llm-hub\.env`).
2. Uncomment `openai>=1.50.0` in `E:\Projects\GenesisAi\requirements.txt`.
3. Use the standard `openai` SDK pointing to GitHub Models (or `D:\free-llm-hub\llm_router.py` for multi-provider failover):
   - **Base URL:** `https://models.inference.ai.azure.com`
   - **API Key:** `os.getenv("GITHUB_TOKEN")`
   - **Model:** `gpt-4o` (or `gpt-4o-mini` for higher rate-limit headroom)
4. Local embeddings (no API key needed): `sentence-transformers` (`all-MiniLM-L6-v2`) + `chromadb` persisted in `E:\Projects\GenesisAi\chroma\`.

---

## 3. Architecture & Files to Create

### Step 1: `src/ingest.py` — PDF & Table Ingestion
- Read `E:\Projects\GenesisAi\Problem 1 KLH_Document.pdf` page-by-page using `pdfplumber`.
- For each page (`pdf_page` 1..28):
  - Extract body text.
  - Extract **tables** via `page.extract_tables()` and format each table as clean **Markdown** (`| col1 | col2 | ...`) so tabular rules are never scrambled:
    - PDF p. 12 (Doc p. 13): College of Engineering `60%` Sem-In / `40%` Sem-End weightage & `40%` pass requirement.
    - PDF p. 15 (Doc p. 16): Absolute Grading table (`90-100: O (10)`, `80-89: A+ (9)`, `70-79: A (8)`, etc.) and Relative Grading formulas (`>= 25` students).
    - PDF p. 4 (Doc p. 5): Program Add-ons & Major Flexibility matrix.
  - Detect the printed document page number from the top-right header (`doc_page = pdf_page + 1`, verified on pages 1–28).
  - Track the current **Section Heading** across pages (e.g., `Attendance requirements leading to promotion`, `Grading Process`, `Betterment`, `Branch Transfer`, `Malpractice penalty policy`, etc.).
- Split into chunks (`chunk_size=750`, `chunk_overlap=150`), keeping table Markdown intact where possible.
- Store in ChromaDB (`chroma/`, collection `klh_rules`) with metadata: `{"section": ..., "doc_page": ..., "pdf_page": ..., "has_table": ...}`.

### Step 2: `src/rag.py` — Retrieval & Grounded Generation
- Load the ChromaDB collection `klh_rules` with the same `all-MiniLM-L6-v2` embedding function.
- `retrieve(query, k=6)`: return top-`k` chunks + metadata (optionally combine with keyword/BM25 boost for exact numbers like `78%`, `72%`, `20 credits`, `40 credits`).
- `answer_question(query)`:
  - Build a strict system prompt:
    - Use **only** the provided context passages.
    - Cite `[Section: <section>, Doc Page: <doc_page> (PDF p. <pdf_page>)]` for every claim.
    - If the context does not contain the answer, respond exactly that the information is not available in `KLH_Document.pdf`.
  - Call the OpenAI-compatible LLM (`GITHUB_TOKEN` / `llm_router`) with `temperature=0.0`.
  - Return `{"answer": ..., "sources": [...]}`.

### Step 3: `src/app.py` — Streamlit Web Portal
- Page title: `KLH Academic Rules Assistant (GENesis AI 1.0)`.
- Chat interface (`st.chat_input` / `st.chat_message`) + sidebar with:
  - Quick-click buttons for the 10 handout test queries.
  - Status indicator (ChromaDB chunk count, active LLM provider).
- Under each assistant response, show an expandable **"Retrieved Sources (Section & Page)"** panel displaying the exact chunks and page numbers used.

### Step 4: `src/eval_queries.py` — Automated Test Suite
- Run all **10 handout test queries** plus **3 out-of-scope queries** (e.g., *"What is the hostel mess fee?"*, *"What is the B.Com attendance rule?"*, *"Who is the current Dean of Academics?"*).
- Print each query, the model's answer, and cited pages so we can verify 100% accuracy before the live demo.

### Step 5: `DESIGN_NOTE.md` — 1-Page Deliverable
- Concisely document:
  1. **Chunking strategy** (why `pdfplumber` Markdown tables + `750/150` char chunks + dual page metadata).
  2. **Retrieval design** (`all-MiniLM-L6-v2` + ChromaDB `k=6` + metadata citations).
  3. **Prompt design** (`temperature=0.0`, strict context-only grounding, explicit out-of-scope refusal).

---

## 4. Verification Checklist (10 Handout Queries)
Verify `src/eval_queries.py` answers all 10 accurately with page citations:
1. Minimum attendance for promotion & sem-end exam (`85%`, Doc p. 12 / PDF p. 11).
2. `78%` medical emergency attendance: eligible for up to `10%` condonation by Principal with medical docs within 1 week + condonation fee, but `0` attendance marks (`<85%`), Doc p. 12 / PDF p. 11.
3. College of Engineering split (`60%` Sem-In, `40%` Sem-End; `40%` minimum in `A+B` and `40%` in `B`), Doc p. 13 / PDF p. 12.
4. `72%` under absolute grading (`A`, Grade Point `8`); relative grading applies when section has `>= 25` registered students, Doc p. 16 / PDF p. 15.
5. First Class with Distinction (`CGPA >= 7.75`, all courses cleared in first attempt within minimum duration; Supplementary disqualifies Distinction), Doc p. 11 & 18 / PDF p. 10 & 17.
6. Betterment eligibility (passed course, `CGPA <= 6.75`, grade `<= C` in theory part; not eligible for Honors if betterment is opted), Doc p. 17 / PDF p. 16.
7. Max credits: `30` per regular semester, `12` in summer term, Doc p. 6–7 / PDF p. 5–6.
8. Minor (`+20` additional credits) vs. Double Major (`+40` additional credits), Doc p. 5 / PDF p. 4.
9. Copying from unauthorized material (expulsion, subject exam cancelled, Rs. 1000 fine) & Impersonation (both expelled, original candidate all subjects cancelled + barred 2 consecutive semesters, outsider handed to police), Doc p. 21–22 / PDF p. 20–21.
10. Branch change: Top `1%` (up to 2nd sem CGPA) or all 1st & 2nd sem courses passed with `CGPA >= 8` (at KLEF discretion, subject to seat availability), effective from `3rd semester`, Doc p. 10–11 / PDF p. 9–10.
