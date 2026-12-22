"""Automated evaluation against all 10 handout test queries + 3 out-of-scope queries."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rag import answer_question  # noqa: E402

TEST_QUERIES = [
    "1. What is the minimum attendance needed for course promotion and to write the semester-end exam?",
    "2. I have 78% attendance because of a medical emergency. Can I write the semester-end exam, what must I do, and will I get attendance marks?",
    "3. In the College of Engineering, how are marks split between Semester-In and Semester-End evaluation, and what is needed to pass?",
    "4. Under absolute grading, what letter grade and grade point does 72% get? When can relative grading be used?",
    "5. What are the conditions for First Class with Distinction, and does taking a supplementary exam affect it?",
    "6. Who is eligible for a betterment exam, and how does it affect an Honors degree?",
    "7. What is the maximum number of credits I can register for in a regular semester and in the summer term?",
    "8. What is the difference between a Minor degree and a Double Major in additional credits required?",
    "9. What are the penalties for copying from unauthorised material and for impersonation in an examination?",
    "10. Can I change my branch? Who is eligible, and from which semester does the change take effect?",
]

OUT_OF_SCOPE_QUERIES = [
    "OOS-1. What is the annual hostel and mess fee for B.Tech students?",
    "OOS-2. What are the attendance rules for the MBA or B.Com program?",
    "OOS-3. Who is the current Vice-Chancellor or Dean of Academics by name?",
]


def main() -> None:
    print("=== HANDOUT TEST QUERIES (1-10) ===\n")
    for q in TEST_QUERIES:
        clean_q = q.split(". ", 1)[1]
        res = answer_question(clean_q)
        print(f"Q: {q}")
        print(f"A: {res['answer']}")
        cites = [
            f"{s['metadata']['section_name']} (p.{s['metadata']['page_number']}, {s['metadata']['content_type']})"
            for s in res["sources"][:3]
        ]
        print(f"Top retrieved: {', '.join(cites)}")
        print("-" * 70)

    print("\n=== OUT-OF-SCOPE QUERIES ===\n")
    for q in OUT_OF_SCOPE_QUERIES:
        clean_q = q.split(". ", 1)[1]
        res = answer_question(clean_q)
        print(f"Q: {q}")
        print(f"A: {res['answer']}")
        print("-" * 70)


if __name__ == "__main__":
    main()
