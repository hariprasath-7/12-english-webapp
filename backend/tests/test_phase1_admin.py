"""Phase 1 tests: Admin student management and vocabulary CRUD/publishing."""


def test_students_and_vocabulary_require_admin(client, student_headers):
    assert client.get("/api/v1/admin/students", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/vocabulary", headers=student_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/students/pre-register",
            json={"email": "new@example.com"},
            headers=student_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/admin/vocabulary",
            json={"word": "Happy", "meaning_en": "Feeling joy"},
            headers=student_headers,
        ).status_code
        == 403
    )


def test_student_pre_register_link_deactivate_and_delete(client, admin_headers):
    # Pre-register a student before they sign in
    pre = client.post(
        "/api/v1/admin/students/pre-register",
        json={"email": "kavya@example.com", "full_name": "Kavya"},
        headers=admin_headers,
    )
    assert pre.status_code == 201, pre.text
    assert pre.json()["linked_profile_id"] is None

    # Duplicate pre-registration blocked
    dup = client.post(
        "/api/v1/admin/students/pre-register",
        json={"email": "kavya@example.com"},
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Student signs in for the first time without sending a name -> pre-registered name links automatically
    login_resp = client.post("/api/v1/auth/dev-login", json={"email": "kavya@example.com"})
    assert login_resp.status_code == 200, login_resp.text
    student_hdrs = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}
    me = client.get("/api/v1/auth/me", headers=student_hdrs)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Kavya"
    student_id = me.json()["id"]

    # Listed under registered students, no longer in pending pre-registered list
    listing = client.get("/api/v1/admin/students?search=kavya", headers=admin_headers).json()
    assert listing["total_students"] == 1
    assert listing["active_students"] == 1
    assert len(listing["students"]) == 1
    assert listing["pre_registered"] == []

    # Detail endpoint returns basic metrics
    detail = client.get(f"/api/v1/admin/students/{student_id}", headers=admin_headers)
    assert detail.status_code == 200
    assert detail.json()["tests_completed"] == 0
    assert detail.json()["spelling_attempts"] == 0

    # Deactivate blocks API access and dev-login
    deact = client.patch(
        f"/api/v1/admin/students/{student_id}/status",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    assert client.get("/api/v1/auth/me", headers=student_hdrs).status_code == 403
    blocked_login = client.post("/api/v1/auth/dev-login", json={"email": "kavya@example.com"})
    assert blocked_login.status_code == 403

    # Reactivate restores access
    react = client.patch(
        f"/api/v1/admin/students/{student_id}/status",
        json={"is_active": True},
        headers=admin_headers,
    )
    assert react.status_code == 200
    assert client.get("/api/v1/auth/me", headers=student_hdrs).status_code == 200

    # Delete removes the student profile
    deleted = client.delete(f"/api/v1/admin/students/{student_id}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get("/api/v1/admin/students", headers=admin_headers).json()["total_students"] == 0


def test_vocabulary_crud_publish_validation_and_dashboard_counts(client, admin_headers):
    # Create draft without Tamil meaning or synonyms
    created = client.post(
        "/api/v1/admin/vocabulary",
        json={
            "word": "Vacation",
            "meaning_en": "A period spent away from work or school",
            "difficulty": "easy",
            "status": "draft",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201, created.text
    word = created.json()
    assert word["word"] == "Vacation"
    assert word["status"] == "draft"
    assert len(word["publish_errors"]) == 2

    # Publishing incomplete word is rejected
    pub_fail = client.post(
        f"/api/v1/admin/vocabulary/{word['id']}/status",
        json={"status": "published"},
        headers=admin_headers,
    )
    assert pub_fail.status_code == 422

    # Complete required fields and publish
    updated = client.patch(
        f"/api/v1/admin/vocabulary/{word['id']}",
        json={
            "meaning_ta": "விடுமுறை",
            "synonyms": ["Holiday", "Break", "holiday"],
            "example_sentence": "We went on vacation.",
        },
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["synonyms"] == ["Holiday", "Break"]
    assert updated.json()["publish_errors"] == []

    pub_ok = client.post(
        f"/api/v1/admin/vocabulary/{word['id']}/status",
        json={"status": "published"},
        headers=admin_headers,
    )
    assert pub_ok.status_code == 200
    assert pub_ok.json()["status"] == "published"

    # Cannot clear required synonyms while published
    bad_edit = client.patch(
        f"/api/v1/admin/vocabulary/{word['id']}",
        json={"synonyms": []},
        headers=admin_headers,
    )
    assert bad_edit.status_code == 422

    # List & dashboard reflect published word
    listing = client.get("/api/v1/admin/vocabulary?status=published", headers=admin_headers).json()
    assert listing["total"] == 1
    assert listing["published_count"] == 1
    assert listing["draft_count"] == 0

    dash = client.get("/api/v1/admin/dashboard", headers=admin_headers).json()
    assert dash["vocabulary_published"] == 1

    # Delete works
    assert client.delete(f"/api/v1/admin/vocabulary/{word['id']}", headers=admin_headers).status_code == 200
    assert client.get("/api/v1/admin/vocabulary", headers=admin_headers).json()["total"] == 0
