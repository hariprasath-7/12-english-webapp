"""Pytest configuration and shared fixtures.

Environment variables are configured before importing the application so the
app engine, storage and provider settings are deterministic for tests.
"""

import os
import shutil
import sys
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
TEST_DB_PATH = TESTS_DIR / "test_app.db"
TEST_STORAGE_DIR = TESTS_DIR / "storage_test"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["AUTH_DEV_MODE"] = "true"
os.environ["DEV_JWT_SECRET"] = "test-dev-secret"
os.environ["ADMIN_EMAILS"] = "admin@example.com"
os.environ["STORAGE_BACKEND"] = "local"
os.environ["LOCAL_STORAGE_DIR"] = str(TEST_STORAGE_DIR)
os.environ["AI_PROVIDER"] = "fixture"
os.environ["OCR_PROVIDER"] = "none"
os.environ["JOB_MAX_ATTEMPTS"] = "2"
os.environ["APP_ENV"] = "test"
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_ANON_KEY"] = ""
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = ""
os.environ["SUPABASE_JWT_SECRET"] = ""

BACKEND_DIR = TESTS_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base  # noqa: E402

ADMIN_EMAIL = "admin@example.com"
STUDENT_EMAIL = "student@example.com"
OTHER_STUDENT_EMAIL = "other@example.com"


@pytest.fixture(autouse=True)
def clean_database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    if TEST_STORAGE_DIR.exists():
        shutil.rmtree(TEST_STORAGE_DIR, ignore_errors=True)
    yield
    Base.metadata.drop_all(engine)
    shutil.rmtree(TEST_STORAGE_DIR, ignore_errors=True)


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


from tests.helpers import login_headers  # noqa: E402


@pytest.fixture()
def admin_headers(client):
    return login_headers(client, ADMIN_EMAIL, "Admin Teacher")


@pytest.fixture()
def student_headers(client):
    return login_headers(client, STUDENT_EMAIL, "Test Student")


@pytest.fixture()
def other_student_headers(client):
    return login_headers(client, OTHER_STUDENT_EMAIL, "Other Student")
