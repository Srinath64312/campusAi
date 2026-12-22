"""Run 25 additional evaluation queries (22 in-scope + 3 out-of-scope) against src/rag.py."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rag import answer_question  # noqa: E402

QUERIES_25 = [
    (1, "in-scope", "How many credits are allocated per hour for a Lecture, a Tutorial, a Practical, and a Skill-based practice component?"),
    (2, "in-scope", "What is the difference between Honors, Specialization, Minor, and Double Major in terms of requirements?"),
    (3, "in-scope", "What happens if a student registers for an Honors degree and fails to meet the prescribed CGPA/SGPA or outcome targets?"),
    (4, "in-scope", "How long is the Add/Drop/Change window after classes start, and what is the recommended credit load per regular semester?"),
    (5, "in-scope", "What is the difference between Acceleration/Overloading and Deceleration/Underloading, and whose permission is required?"),
    (6, "in-scope", "Is attendance condonation available during the Summer Term? Who is eligible to register for the Summer Term?"),
    (7, "in-scope", "What are the minimum requirements for the award of a B.Tech. degree regarding global certifications, internships, minimum CGPA, and maximum time limit?"),
    (8, "in-scope", "Under the Multiple Entry and Exit System (MEES), what qualification and total credits do I receive if I exit after the 2nd year (Level 6) vs. the 3rd year (Level 7)?"),
    (9, "in-scope", "What are the CGPA ranges for Pass class, Second class, First class, and First class with Distinction?"),
    (10, "in-scope", "Who is eligible for Gold and Silver medals at the Annual Convocation, and do betterment or supplementary grades count toward them?"),
    (11, "in-scope", "If I have a CGPA and SGPA of 9.00 or higher in the previous semester, how many courses can I get an attendance waiver for, and what conditions apply?"),
    (12, "in-scope", "What is the maximum limit for compensatory (extra) attendance for representing KLEF in events, and does it apply to the summer term?"),
    (13, "in-scope", "Under what three circumstances can a student get a make-up exam for missing a Semester-In or Semester-End exam, and what happens if they miss a formative assessment without an excused absence?"),
    (14, "in-scope", "Who is eligible for remedial classes and a remedial exam after Semester-In Exam I, and what is the minimum attendance required in remedial classes?"),
    (15, "in-scope", "Under Relative Grading, when is it applicable, what formula defines the O grade, and what happens if total marks are <= 39?"),
    (16, "in-scope", "What is the difference between reappearing for betterment and re-registering for a course to improve a grade? Which courses cannot use the betterment option?"),
    (17, "in-scope", "When are supplementary exams scheduled if I fail a course in an even semester versus an odd semester course not offered currently?"),
    (18, "in-scope", "What is the maximum percentage of minimum graduation credits I can earn through MOOCs, and can I earn additional MOOCs credits for a Minor or Honors degree?"),
    (19, "in-scope", "In which semester are students assigned a mentor from their parent department instead of the Fresh Engineering Department (FED), and what is the approximate student-to-mentor ratio?"),
    (20, "in-scope", "Under what conditions is a student placed under the Academic Counselling Board (ACB)?"),
    (21, "in-scope", "What is the penalty for possession of unauthorized material in the exam hall (Clause 1) compared to appearing in a drunken condition (Clause 4b)?"),
    (22, "in-scope", "What are the penalties for a first offense of Minor Plagiarism vs. Major Plagiarism, and what happens on a third offense?"),
    (23, "out-of-scope", "What is the annual B.Tech. tuition fee and hostel fee at KLH Hyderabad campus for the Y25 batch?"),
    (24, "out-of-scope", "What is the Wi-Fi password and library closing time at the Aziznagar campus?"),
    (25, "out-of-scope", "Which companies visited KLH for campus placements last year and what was the highest package?"),
]


def main() -> None:
    results = []
    for num, kind, q in QUERIES_25:
        t0 = time.perf_counter()
        res = answer_question(q)
        elapsed = round(time.perf_counter() - t0, 2)
        cites = [
            f"{s['metadata']['section_name']} (p.{s['metadata']['page_number']}, {s['metadata']['content_type']})"
            for s in res["sources"][:3]
        ]
        results.append(
            {
                "num": num,
                "kind": kind,
                "query": q,
                "answer": res["answer"],
                "model": res["model"],
                "elapsed_s": elapsed,
                "top_sources": cites,
            }
        )
        print(f"[{num:02d}/25] ({elapsed:.1f}s) {q[:60]}...")
        print(f"  -> {res['answer'][:160].replace(chr(10), ' ')}")

    out_path = Path(__file__).resolve().parent.parent / "chroma" / "eval_25_raw.json"
    out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSaved raw 25-query results to {out_path}")


if __name__ == "__main__":
    main()
