import os
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_students.db"

from app.core.config import settings
from app.main import app, ensure_default_admin
from app.db.session import Base, engine


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    ensure_default_admin()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)
    if os.path.exists("test_students.db"):
        os.remove("test_students.db")


def test_full_workflow(client: TestClient):
    # 1. Health check
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    # 2. Protected admin route without token
    r = client.get("/api/admin/subjects")
    assert r.status_code == 401

    # 3. Admin login
    r = client.post(
        "/api/auth/login",
        json={
            "username": settings.DEFAULT_ADMIN_USERNAME,
            "password": settings.DEFAULT_ADMIN_PASSWORD,
        },
    )
    assert r.status_code == 200
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 4. Create subject
    r = client.post(
        "/api/admin/subjects",
        json={"name": "Matematika", "description": "Matematika fanidan testlar", "icon": "Calculator"},
        headers=headers,
    )
    assert r.status_code == 201
    subject_id = r.json()["id"]

    # 5. Create & publish session
    r = client.post(
        "/api/admin/sessions",
        json={
            "subject_id": subject_id,
            "title": "1-sessiya — Matematika savol-javob",
            "duration_minutes": 15,
            "is_published": True,
        },
        headers=headers,
    )
    assert r.status_code == 201
    session_id = r.json()["id"]

    # 6. Add questions
    r = client.post(
        f"/api/admin/sessions/{session_id}/questions",
        json={
            "text": "2 + 2 nechiga teng?",
            "explanation": "Oddiy qo'shish amali: 2 + 2 = 4.",
            "options": [
                {"text": "3", "is_correct": False},
                {"text": "4", "is_correct": True},
                {"text": "5", "is_correct": False},
            ],
        },
        headers=headers,
    )
    assert r.status_code == 201
    q1 = r.json()
    correct_opt_id = next(o["id"] for o in q1["options"] if o["is_correct"])

    # 7. Import text fallback & confirm
    r = client.post(
        "/api/admin/import/text",
        json={
            "session_id": session_id,
            "raw_text": "1. 5 * 5 nechiga teng?\nA) 20\n*B) 25\nC) 30",
        },
        headers=headers,
    )
    assert r.status_code == 200
    imported = r.json()["questions"]
    assert len(imported) == 1

    r = client.post(
        "/api/admin/import/confirm",
        json={"session_id": session_id, "questions": imported},
        headers=headers,
    )
    assert r.status_code == 201
    assert r.json()["added"] == 1

    # 8. Public endpoints
    r = client.get("/api/subjects")
    assert r.status_code == 200
    assert len(r.json()) == 1
    assert r.json()[0]["session_count"] == 1

    r = client.get(f"/api/subjects/{subject_id}")
    assert r.status_code == 200
    assert r.json()["sessions"][0]["question_count"] == 2

    # 9. Start test attempt
    r = client.post("/api/attempts/start", json={"session_id": session_id})
    assert r.status_code == 200
    attempt_id = r.json()["attempt_id"]
    assert len(r.json()["questions"]) == 2

    # 10. Submit answer & immediate check
    r = client.post(
        f"/api/attempts/{attempt_id}/answer",
        json={"question_id": q1["id"], "selected_option_id": correct_opt_id},
    )
    assert r.status_code == 200
    assert r.json()["is_correct"] is True
    assert r.json()["explanation"] == "Oddiy qo'shish amali: 2 + 2 = 4."

    # 11. Pause & resume
    r = client.post(f"/api/attempts/{attempt_id}/pause")
    assert r.status_code == 200
    assert r.json()["status"] == "paused"

    r = client.post(f"/api/attempts/{attempt_id}/resume")
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"

    # 12. Finish & verify backend score
    r = client.post(f"/api/attempts/{attempt_id}/finish")
    assert r.status_code == 200
    res = r.json()
    assert res["total_questions"] == 2
    assert res["correct_count"] == 1
    assert res["incorrect_count"] == 0
    assert res["unanswered_count"] == 1
    assert res["final_score"] == 50.0
