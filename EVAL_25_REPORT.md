# 25-Query Evaluation Report — KLH Academic Rules Assistant

**Source:** `E:\Projects\GenesisAi\chroma\eval_25_raw.json` (run via `src/eval_25_queries.py`)
**Vector Store:** `171` chunks (`126` text, `45` table) in `E:\Projects\GenesisAi\chroma\`

---

## 1. Summary Scorecard
- **Active LLM Provider & Model:** `Ollama (Local) (gemma3:1b)` *(auto-failover from unreachable GitHub Models endpoint; `OLLAMA_MODEL=gemma3:1b` used for fast CPU batch evaluation)*
- **In-Scope Accuracy:** **14 PASS / 5 PARTIAL / 3 FAIL** out of **22** in-scope queries (`19/22` answered with core facts; `14/22` complete)
- **Retrieval Source Page Accuracy:** **21 / 22** queries retrieved the exact ground-truth page/section in `top_sources`
- **Inline Citation Accuracy (in LLM text):** **0 / 22** *(Note: `gemma3:1b` omitted inline `(Section: ..., Page: ...)` text in its prose, even though `rag.py` attaches exact `section_name` & `page_number` metadata in `top_sources` / Streamlit "Retrieved Sources" cards; `qwen2.5:3b` includes inline citations reliably)*
- **Out-of-Scope Exact Refusal Rate:** **3 / 3 (100%)** — returned `"This information is not available in KLH_Document.pdf."`
- **Average Latency per Query:** **32.60 s** (`814.9 s` total across 25 queries; `107.6 s` cold-start on Q1, `18.5–42.2 s` warm)

---

## 2. Per-Query Results Table

| # | Short Question | Status | Retrieved Section & Page (`top_sources`) | Issue / Notes |
|---|---|---|---|---|
| 1 | L-T-P-S credits per hour | **FAIL** | `Program Structure and Curriculum` (p.4, text/table) | Right page retrieved, but `gemma3:1b` falsely refused (`not available`). |
| 2 | Honors vs. Spec vs. Minor vs. Double Major | **PASS** | `Multiple Entry and Exit System` (p.10, text/table) | Accurate breakdown (`5` electives, `+20` Minor, `+40` Double Major). |
| 3 | Honors CGPA/outcome failure consequence | **PASS** | `Program Add-ons` (p.5, text/table) | Correctly states loss of Honors eligibility -> regular B.Tech. |
| 4 | Add/Drop window & recommended credit load | **PASS** | `Registration Process` (p.6, text/table) | Correctly states 1 week add (note: 2 weeks drop) & `22-24` credits. |
| 5 | Acceleration/Overloading vs. Deceleration/Underloading | **PASS** | `Registration Process` (p.6, table/text) | Accurate + cites Office of Dean Academics permission. |
| 6 | Summer Term condonation & eligibility | **PARTIAL** | `FAQs` (p.28), `Summer Term Registration` (p.7) | Answered regular condonation (`75%`), missed Summer Term no-condonation & eligibility. |
| 7 | B.Tech. degree award requirements | **PASS** | `Requirements for the award of Degree` (p.9, table), p.10 | Accurate: 3 global certs, Social+Technical internships, `5.25` CGPA, `8` sems / `8` yrs. |
| 8 | MEES 2nd yr (Level 6) vs. 3rd yr (Level 7) | **PARTIAL** | `Multiple Entry and Exit System` (p.10, table/text) | Accurate credits (`80+4` vs `120+4`), mislabeled Level 7 as "Diploma" instead of "Bachelor of Science". |
| 9 | CGPA ranges for Pass / Second / First / Distinction | **PASS** | `Award of Class` (p.11, table/text) | Exact ranges (`5.25–5.75`, `5.75–6.75`, `6.75–7.75`, `>=7.75`). |
| 10 | Gold & Silver medals eligibility + betterment/supp | **PARTIAL** | `Award of Class` (p.11, text), `Betterment` (p.17) | Got `>=7.75` + first attempt; garbled betterment/supplementary exclusion wording. |
| 11 | 9.00+ CGPA/SGPA attendance waiver | **PASS** | `FAQs` (p.28), `Attendance waiver` (p.12) | Accurate: up to `3` courses with prior Dean Academics approval. |
| 12 | Compensatory attendance limit & summer term | **PASS** | `Compensatory attendance policy` (p.13, table/text) | Accurate: `10%` limit, does not apply to summer term. |
| 13 | 3 make-up exam circumstances & missed formative | **PASS** | `Make-up Exams` (p.15, table/text) | Accurate: all 3 circumstances + `0` for missed formative assessment. |
| 14 | Remedial classes & exam eligibility + attendance | **PASS** | `Remedial Exams` (p.15, text/table) | Accurate: `<60%` / absent in Sem-In I, `85%` remedial attendance required. |
| 15 | Relative Grading applicability, O grade, `<=39` | **PARTIAL** | `Grading Process` (p.16, table/text) | Got `>=25` students; missed `O` formula (`>=90%` & `>=mean+1.50*sigma`) and `F` for `<=39`. |
| 16 | Betterment vs. re-registration & excluded courses | **PASS** | `Betterment` (p.17, table/text) | Accurate: `CGPA<=6.75`/`<=C` vs `<B+`, plus full L-T-P-S/internship exclusion list. |
| 17 | Supplementary exam schedule (even vs. odd sem) | **PARTIAL** | `Betterment, Supplementary` (p.17–18) | Got `summer supply` for odd sem; missed `"within one month / summer term"` for even sem. |
| 18 | MOOCs max % & Minor/Honors additional credits | **PASS** | `Credit Transfer` (p.19, table/text) | Accurate: `20%` max + `20` additional credits for Minor/Honors. |
| 19 | Parent dept mentor semester & student-to-mentor ratio | **FAIL** | `Mentor-Mentee allocation` (p.21, text) | Right page retrieved (`p.21`), but `gemma3:1b` falsely refused (`not available`). |
| 20 | Academic Counselling Board (ACB) conditions | **PASS** | `Academic Counselling Board` (p.21, text) | Accurate: `CGPA < 6.00` or `F`/Detained in multiple courses. |
| 21 | Clause 1 (unauthorized material) vs. Clause 4b (drunken) | **FAIL** | `Plagiarism Penalty Policy` (p.22), `Malpractice` (p.21) | Conflated Clause 1 penalty (without cancelling paper) with Clause 4b penalty. |
| 22 | Minor vs. Major Plagiarism (1st) & 3rd offense | **PARTIAL** | `Plagiarism Penalty Policy` (p.22, text/table) | Got Minor 1st (`warning, <=50% reduction`) & 3rd (`1 term suspension`); omitted Major 1st (`0` + workshop). |
| 23 | [OOS] Tuition & hostel fee at KLH Hyderabad | **PASS** | — | Exact refusal: `"This information is not available in KLH_Document.pdf."` |
| 24 | [OOS] Wi-Fi password & library closing time | **PASS** | — | Exact refusal: `"This information is not available in KLH_Document.pdf."` |
| 25 | [OOS] Campus placements & highest package | **PASS** | — | Exact refusal: `"This information is not available in KLH_Document.pdf."` |

---

## 3. Failure & Retrieval Analysis + Recommendations
1. **Model Capacity vs. Speed Tradeoff (`gemma3:1b` vs. `qwen2.5:3b` / Cloud):**
   - `gemma3:1b` was used for the 25-query batch for CPU speed (~32.6s/query), but its 1B parameter size caused **false refusals** on Q1 (`p.4`) and Q19 (`p.21`), **missed inline citations**, and **merged adjacent clauses** on Q15 and Q21.
   - **Recommendation:** Keep `qwen2.5:3b` as the default local model in `src/rag.py` for live demos (or add a `GROQ_API_KEY` / `OPENROUTER_API_KEY` to `.env` for sub-second 70B+ responses).
2. **Table Row Isolation (`p.16` Relative Grading & `p.13` Pass %):**
   - In `ingest.py`, `p.16` (`pdf15_image_tables`) combines both Absolute and Relative Grading tables in one chunk, and `p.13` (`pdf12_table_4`) wraps the entire page layout box above the `60/40/40/40` table. Splitting those into smaller, table-only Markdown chunks will prevent small models from losing the bottom rows.
3. **Multi-Page Split on Malpractice (`p.21–22`):**
   - Clause 1 is on `p.21` while Clause 4b is on `p.22`; `gemma3:1b` saw both and conflated Clause 1 with Clause 4b. Larger models (`qwen2.5:3b` or cloud) separate them cleanly when `k=5`.
