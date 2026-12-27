from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_list_and_ingest_documents() -> None:
    initial = client.get("/api/documents")
    assert initial.status_code == 200
    assert len(initial.json()) >= 4

    created = client.post(
        "/api/documents",
        json={
            "title": "Conference & Learning Budget Policy",
            "category": "People & Benefits",
            "content": "Section 5.1 Annual Learning Budget: Every engineer receives $1,000 per year for courses, books, or tech conferences.",
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["status"] == "indexed"
    assert body["chunk_count"] >= 1


def test_chat_citations_and_workflow_approval_idempotency() -> None:
    res = client.post(
        "/api/chat",
        json={"message": "Request GitHub and Slack access provisioning for new engineer Maya", "role": "admin"},
    )
    assert res.status_code == 200
    data = res.json()
    assert len(data["citations"]) >= 1
    assert data["proposed_workflow"] is not None
    wf_id = data["proposed_workflow"]["id"]

    # First approval transitions to completed
    a1 = client.post(f"/api/workflows/{wf_id}/approve")
    assert a1.status_code == 200
    assert a1.json()["status"] == "completed"
    assert a1.json()["attempts"] == 1

    # Second approval is idempotent (attempts stays 1)
    a2 = client.post(f"/api/workflows/{wf_id}/approve")
    assert a2.status_code == 200
    assert a2.json()["attempts"] == 1


def test_eval_suite_meets_quality_gate() -> None:
    res = client.post("/api/evals/run")
    assert res.status_code == 200
    summary = res.json()
    assert summary["total"] == 12
    assert summary["pass_rate"] >= 0.90
