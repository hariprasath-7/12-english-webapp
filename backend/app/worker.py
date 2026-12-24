"""Standalone worker for reliable document processing and AI question generation.

Run from the backend directory:
    python -m app.worker            # poll forever
    python -m app.worker --once     # process queued jobs once and exit

This lets document processing run outside Vercel's serverless request timeout.
"""

import sys
import time

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.logging import configure_logging, get_logger
from app.models.job import JobStatus
from app.repositories import job_repo
from app.services.jobs.service import run_job_once

logger = get_logger(__name__)


def process_queue_once() -> int:
    settings = get_settings()
    with SessionLocal() as db:
        jobs = job_repo.list_jobs(db, status=JobStatus.QUEUED, limit=20)
    # Oldest first so uploads are handled in order.
    processed = 0
    for job in reversed(jobs):
        status = run_job_once(job.id, settings)
        logger.info("Worker processed job %s -> %s", job.id, status)
        processed += 1
    return processed


def main() -> None:
    settings = get_settings()
    configure_logging(settings.log_level)
    once = "--once" in sys.argv
    logger.info("Worker started (once=%s, database=%s)", once, settings.database_url.split("@")[-1])
    while True:
        try:
            processed = process_queue_once()
        except Exception as exc:  # keep the worker alive across unexpected errors
            logger.exception("Worker loop error: %s", exc)
            processed = 0
        if once:
            return
        time.sleep(0.5 if processed else 3.0)


if __name__ == "__main__":
    main()
