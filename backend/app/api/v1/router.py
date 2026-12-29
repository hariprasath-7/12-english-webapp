from fastapi import APIRouter

from app.api.v1 import (
    admin_chapters,
    admin_questions,
    admin_students,
    admin_textbooks,
    admin_vocabulary,
    antonyms,
    auth,
    exam,
    lessons,
    progress,
    pyq,
    study,
    tests,
    vocabulary_practice,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(lessons.router)
api_router.include_router(study.router)
api_router.include_router(tests.router)
api_router.include_router(progress.router)
api_router.include_router(vocabulary_practice.router)
api_router.include_router(antonyms.router)
api_router.include_router(exam.router)
api_router.include_router(pyq.router)
api_router.include_router(admin_textbooks.router)
api_router.include_router(admin_chapters.router)
api_router.include_router(admin_questions.router)
api_router.include_router(admin_students.router)
api_router.include_router(admin_vocabulary.router)
