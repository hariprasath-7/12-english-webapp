"""Authentication, authorization and ownership tests."""

from app.core.database import SessionLocal
from app.models.profile import Profile
from tests.conftest import ADMIN_EMAIL, STUDENT_EMAIL
from tests.helpers import seed_published_chapter


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["storage_backend"] == "local"


def test_auth_config_exposes_dev_mode(client):
    body = client.get("/api/v1/auth/config").json()
    assert body["dev_auth_enabled"] is True
    assert body["supabase_configured"] is False


def test_me_requires_authentication(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-token"}).status_code == 401


def test_invalid_dev_token_rejected(client):
    import jwt

    bad = jwt.encode({"sub": "abc", "email": STUDENT_EMAIL, "exp": 9999999999}, "wrong-secret", algorithm="HS256")
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {bad}"})
    assert response.status_code == 401


def test_student_login_creates_student_profile(client):
    response = client.post("/api/v1/auth/dev-login", json={"email": STUDENT_EMAIL, "full_name": "Student One"})
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["role"] == "student"
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == STUDENT_EMAIL


def test_admin_bootstrap_from_allowlist_only(client):
    admin = client.post("/api/v1/auth/dev-login", json={"email": ADMIN_EMAIL, "full_name": "Admin"}).json()
    assert admin["user"]["role"] == "admin"
    student = client.post("/api/v1/auth/dev-login", json={"email": STUDENT_EMAIL}).json()
    assert student["user"]["role"] == "student"


def test_profile_update_cannot_self_assign_admin(client, student_headers):
    response = client.patch("/api/v1/auth/me", json={"full_name": "Renamed", "role": "admin"}, headers=student_headers)
    assert response.status_code == 200
    assert response.json()["full_name"] == "Renamed"
    assert response.json()["role"] == "student"
    with SessionLocal() as db:
        profile = db.query(Profile).filter(Profile.email == STUDENT_EMAIL).one()
        assert profile.role == "student"


def test_student_cannot_access_admin_endpoints(client, student_headers):
    assert client.get("/api/v1/admin/dashboard", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/textbooks", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/questions", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/chapters", headers=student_headers).status_code == 403
    response = client.post(
        "/api/v1/admin/questions",
        json={"chapter_id": "00000000-0000-0000-0000-000000000000", "question_type": "mcq", "prompt": "x"},
        headers=student_headers,
    )
    assert response.status_code == 403


def test_admin_can_access_admin_endpoints(client, admin_headers):
    response = client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["textbooks_total"] == 0


def test_student_cannot_read_other_students_test(client, student_headers, other_student_headers):
    ids = seed_published_chapter()
    created = client.post(
        "/api/v1/tests", json={"chapter_id": str(ids["chapter_id"]), "question_count": 2}, headers=student_headers
    )
    assert created.status_code == 201, created.text
    test_id = created.json()["id"]

    # Owner can read, another student gets 404 (not leaked).
    assert client.get(f"/api/v1/tests/{test_id}", headers=student_headers).status_code == 200
    assert client.get(f"/api/v1/tests/{test_id}", headers=other_student_headers).status_code == 404
    assert client.get(f"/api/v1/tests/{test_id}/result", headers=other_student_headers).status_code == 404
    assert client.post(f"/api/v1/tests/{test_id}/submit", headers=other_student_headers).status_code == 404


def test_unauthenticated_student_endpoints_rejected(client):
    assert client.get("/api/v1/lessons").status_code == 401
    assert client.get("/api/v1/progress").status_code == 401
    assert client.post("/api/v1/tests", json={"question_count": 5}).status_code == 401
