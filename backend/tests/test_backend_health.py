"""Backend API health, metadata, error contract, and OpenAPI smoke tests."""

from app.main import app


def test_root_metadata_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["docs"] == "/docs"
    assert body["api"] == "/api/v1"
    assert body["name"]


def test_health_endpoint_reports_ok_and_runtime_config(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["storage_backend"] == "local"
    assert body["ai_provider"] == "fixture"
    assert body["ocr_provider"] == "none"
    assert body["environment"] == "test"


def test_validation_error_contract_returns_structured_422(client):
    response = client.post("/api/v1/auth/dev-login", json={})
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    assert body["detail"]
    assert isinstance(body["errors"], list)
    assert len(body["errors"]) >= 1
    assert {"field", "message"} <= set(body["errors"][0].keys())


def test_app_error_contract_returns_structured_404(client, student_headers):
    missing_id = "00000000-0000-0000-0000-000000000000"
    response = client.get(f"/api/v1/tests/{missing_id}", headers=student_headers)
    assert response.status_code == 404
    body = response.json()
    assert body["code"] == "not_found"
    assert body["detail"]
    assert body["errors"] == []


def test_openapi_schema_and_core_routes_registered(client):
    response = client.get("/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == app.title
    paths = set(schema["paths"].keys())
    expected_paths = {
        "/",
        "/health",
        "/api/v1/auth/config",
        "/api/v1/auth/dev-login",
        "/api/v1/auth/me",
        "/api/v1/lessons",
        "/api/v1/tests",
        "/api/v1/progress",
        "/api/v1/exam/one-marks",
        "/api/v1/pyq/papers",
        "/api/v1/admin/dashboard",
    }
    assert expected_paths <= paths


def test_cors_preflight_allows_configured_frontend_origin(client):
    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
