"""Student progress endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.profile import Profile
from app.schemas.progress import ProgressOverviewOut
from app.services.progress import service as progress_service

router = APIRouter(prefix="/progress", tags=["progress"])


@router.get("", response_model=ProgressOverviewOut)
def get_progress(student: Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    return progress_service.overview(db, student)
