"""Score the developer checklist from saved outputs or four fresh input files."""
import json
from pathlib import Path
import re
import statistics
import sys

HERE = Path(__file__).resolve().parent
QUESTIONS = json.loads((HERE / "questions.json").read_text())
NAMES = ["r4", "r5", "closed", "grounded"]
RESULTS = HERE / "results.json"


def combine(paths):
    if len(paths) != len(NAMES):
        raise SystemExit("Give R4, R5, closed and grounded JSON paths in that order.")
    runs = {name: json.loads(Path(path).read_text()) for name, path in zip(NAMES, paths)}
    outputs = []
    for run in runs.values():
        if [row["question"] for row in run] != [q for _, q, _ in QUESTIONS]:
            raise ValueError("Unexpected questions or order")
    for i, (product, q, _) in enumerate(QUESTIONS):
        row = dict(product=product, question=q)
        for name, run in runs.items():
            record = run[i]
            row[name] = {key: value for key, value in record.items()
                         if key not in ("product", "question")}
        outputs.append(row)
    RESULTS.write_text(json.dumps(outputs, indent=2, ensure_ascii=False) + "\n")


def score(outputs):
    if len(outputs) != len(QUESTIONS):
        raise ValueError("Incomplete run")
    for name in NAMES:
        hits = []
        for row, (product, q, terms) in zip(outputs, QUESTIONS):
            assert (row["product"], row["question"]) == (product, q)
            if all(re.search(term, row[name]["answer"], re.I) for term in terms):
                hits.append(product)
        median = statistics.median(row[name]["ms"] for row in outputs)
        truncated = sum(row[name].get("finish") == "length" for row in outputs)
        print(name, len(hits), "/", len(outputs), "ERPNext", hits.count("ERPNext"),
              "Frappe", hits.count("Frappe"), "median ms", median, "token caps", truncated)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        combine(sys.argv[1:])
    score(json.loads(RESULTS.read_text()))
