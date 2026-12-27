from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.agent import run_agent
from app.models import EvalCaseResult, EvalSummary


def execute_evals(live: bool = False) -> EvalSummary:
    dataset_path = Path(__file__).resolve().parent / "dataset.json"
    cases = json.loads(dataset_path.read_text(encoding="utf-8"))

    results: list[EvalCaseResult] = []
    latencies: list[int] = []
    citation_hits = 0
    tool_hits = 0

    for case in cases:
        resp = run_agent(case["query"], role="admin", force_demo=not live)
        latencies.append(resp.latency_ms)

        expected_doc = case["expected_doc_code"]
        expected_tool = case["expected_tool"]
        expect_wf = case["expect_workflow"]

        cited_codes = [c.chunk_id.split("-c")[0] for c in resp.citations]
        if expected_doc is None:
            citation_hit = len(cited_codes) == 0 and "could not find grounded information" in resp.reply.lower()
        else:
            citation_hit = expected_doc in cited_codes

        used_tools = [t.tool_name for t in resp.traces]
        tool_hit = expected_tool in used_tools
        workflow_hit = (resp.proposed_workflow is not None) if expect_wf else (resp.proposed_workflow is None)

        passed = citation_hit and tool_hit and workflow_hit
        if citation_hit:
            citation_hits += 1
        if tool_hit:
            tool_hits += 1

        notes = "PASS" if passed else (
            f"citation_hit={citation_hit} (got {cited_codes}), "
            f"tool_hit={tool_hit} (got {used_tools}), workflow_hit={workflow_hit}"
        )
        results.append(
            EvalCaseResult(
                case_id=case["case_id"],
                query=case["query"],
                expected_doc_code=expected_doc,
                expected_tool=expected_tool,
                passed=passed,
                citation_hit=citation_hit,
                tool_hit=tool_hit,
                workflow_hit=workflow_hit,
                latency_ms=resp.latency_ms,
                notes=notes,
            )
        )

    total = len(results)
    passed_count = sum(1 for r in results if r.passed)
    sorted_lat = sorted(latencies)
    p95_idx = max(0, min(len(sorted_lat) - 1, math.ceil(0.95 * len(sorted_lat)) - 1))

    return EvalSummary(
        total=total,
        passed=passed_count,
        pass_rate=round(passed_count / max(total, 1), 4),
        citation_accuracy=round(citation_hits / max(total, 1), 4),
        tool_accuracy=round(tool_hits / max(total, 1), 4),
        p95_latency_ms=sorted_lat[p95_idx] if sorted_lat else 0,
        ran_at=datetime.now(timezone.utc).isoformat(),
        results=results,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Run OpsPilot LLM Eval Suite")
    parser.add_argument("--min-pass-rate", type=float, default=0.90)
    args = parser.parse_args()

    summary = execute_evals()
    print(f"OpsPilot Eval Suite: {summary.passed}/{summary.total} passed ({summary.pass_rate * 100:.1f}%)")
    print(f"  Citation accuracy : {summary.citation_accuracy * 100:.1f}%")
    print(f"  Tool accuracy     : {summary.tool_accuracy * 100:.1f}%")
    print(f"  p95 latency       : {summary.p95_latency_ms}ms")
    for r in summary.results:
        icon = "PASS" if r.passed else "FAIL"
        print(f"  [{icon}] {r.case_id}: {r.notes}")

    if summary.pass_rate < args.min_pass_rate:
        print(f"FAILED: pass rate {summary.pass_rate:.2f} < threshold {args.min_pass_rate:.2f}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
