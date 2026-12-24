"""Test Mode endpoints. Answer keys are never returned before submission."""

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.profile import Profile
from app.schemas.test import (
    SaveResponseRequest,
    SaveResponseResult,
    SelfAssessmentRequest,
    SelfAssessmentResult,
    TestCreateRequest,
    TestResultOut,
    TestSessionOut,
    TestSummaryOut,
)
from app.services.tests import service as test_service

router = APIRouter(prefix="/tests", tags=["tests"])


@router.post("", response_model=TestSessionOut, status_code=status.HTTP_201_CREATED)
def create_test(
    payload: TestCreateRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.create_test(db, student, payload)


@router.get("", response_model=list[TestSummaryOut])
def list_tests(student: Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    return test_service.list_tests(db, student)


@router.get("/{test_id}", response_model=TestSessionOut)
def get_test(
    test_id: uuid.UUID,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.get_test(db, student, test_id)


@router.put("/{test_id}/responses/{response_id}", response_model=SaveResponseResult)
def save_response(
    test_id: uuid.UUID,
    response_id: uuid.UUID,
    payload: SaveResponseRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.save_response(db, student, test_id, response_id, payload)


@router.post("/{test_id}/submit", response_model=TestResultOut)
def submit_test(
    test_id: uuid.UUID,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.submit_test(db, student, test_id)


@router.get("/{test_id}/result", response_model=TestResultOut)
def get_result(
    test_id: uuid.UUID,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.get_result(db, student, test_id)


@router.put("/{test_id}/responses/{response_id}/self-assessment", response_model=SelfAssessmentResult)
def self_assess(
    test_id: uuid.UUID,
    response_id: uuid.UUID,
    payload: SelfAssessmentRequest,
    student: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_service.set_self_assessment(db, student, test_id, response_id, payload.self_assessment)
