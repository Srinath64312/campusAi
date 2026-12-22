"""Streamlit web portal for the KLH Academic Rules Assistant (RAG)."""

from __future__ import annotations

import sys
from pathlib import Path

import streamlit as st

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ingest import STORE_DIR, VECTORS_PATH, build_index  # noqa: E402
from rag import DEFAULT_MODEL, answer_question, get_chunk_count  # noqa: E402

SAMPLE_QUERIES = [
    "What is the minimum attendance needed for course promotion and to write the semester-end exam?",
    "I have 78% attendance because of a medical emergency. Can I write the semester-end exam, what must I do, and will I get attendance marks?",
    "In the College of Engineering, how are marks split between Semester-In and Semester-End evaluation, and what is needed to pass?",
    "Under absolute grading, what letter grade and grade point does 72% get? When can relative grading be used?",
    "What are the conditions for First Class with Distinction, and does taking a supplementary exam affect it?",
    "Who is eligible for a betterment exam, and how does it affect an Honors degree?",
    "What is the maximum number of credits I can register for in a regular semester and in the summer term?",
    "What is the difference between a Minor degree and a Double Major in additional credits required?",
    "What are the penalties for copying from unauthorised material and for impersonation in an examination?",
    "Can I change my branch? Who is eligible, and from which semester does the change take effect?",
]

st.set_page_config(
    page_title="KLH Academic Rules Assistant",
    page_icon="📘",
    layout="wide",
)

st.title("📘 KLH Academic Rules Assistant")
st.caption(
    "GENesis AI 1.0 · Grounded RAG over `Problem 1 KLH_Document.pdf` (Y25 B.Tech. AI & DS Regulations)"
)

if not VECTORS_PATH.exists():
    with st.spinner("Building vector index from KLH_Document.pdf..."):
        build_index()

try:
    chunk_count = get_chunk_count()
except Exception:
    chunk_count = build_index()

with st.sidebar:
    st.header("System Status")
    st.success(f"Indexed chunks: **{chunk_count}**")
    st.info(f"Primary LLM: **{DEFAULT_MODEL}** (auto-failover to Groq/OpenRouter/Ollama)")
    st.divider()
    st.subheader("10 Handout Test Queries")
    selected_sample = None
    for idx, q in enumerate(SAMPLE_QUERIES, start=1):
        if st.button(f"Q{idx}: {q[:52]}...", key=f"sample_{idx}", use_container_width=True):
            selected_sample = q

if "messages" not in st.session_state:
    st.session_state.messages = []

for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])
        if msg.get("sources"):
            with st.expander("Retrieved Sources (Section, Page & Type)"):
                for s in msg["sources"]:
                    meta = s["metadata"]
                    st.markdown(
                        f"**{meta['section_name']}** — Page `{meta['page_number']}` "
                        f"(`{meta['content_type']}`) · score `{s['score']}`"
                    )
                    st.code(s["text"], language="markdown")

user_prompt = st.chat_input("Ask a question about KLH Y25 academic rules...")
active_query = selected_sample or user_prompt

if active_query:
    st.session_state.messages.append({"role": "user", "content": active_query})
    with st.chat_message("user"):
        st.markdown(active_query)

    with st.chat_message("assistant"):
        with st.spinner("Searching KLH_Document.pdf and generating grounded answer..."):
            try:
                result = answer_question(active_query)
                st.markdown(result["answer"])
                st.caption(f"Served by: `{result['model']}`")
                with st.expander("Retrieved Sources (Section, Page & Type)"):
                    for s in result["sources"]:
                        meta = s["metadata"]
                        st.markdown(
                            f"**{meta['section_name']}** — Page `{meta['page_number']}` "
                            f"(`{meta['content_type']}`) · score `{s['score']}`"
                        )
                        st.code(s["text"], language="markdown")
                st.session_state.messages.append(
                    {
                        "role": "assistant",
                        "content": result["answer"],
                        "sources": result["sources"],
                    }
                )
            except Exception as exc:
                st.error(f"Error: {exc}")
