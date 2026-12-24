"""PDF text extraction with page-number preservation and OCR fallback."""

from dataclasses import dataclass, field

from app.core.config import Settings
from app.core.exceptions import ValidationAppError
from app.core.logging import get_logger
from app.services.pdf.ocr import ocr_image_bytes

logger = get_logger(__name__)

PDF_MAGIC = b"%PDF-"
MAX_PAGES = 2000
# Render DPI for OCR fallback images.
OCR_DPI = 200


@dataclass
class PageText:
    page_number: int  # 1-based, preserved from the source PDF
    text: str
    char_count: int = 0
    used_ocr: bool = False


@dataclass
class ExtractionResult:
    pages: list[PageText]
    page_count: int
    ocr_pages: list[int] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    title: str | None = None


def is_valid_pdf_bytes(data: bytes) -> bool:
    if not data or not data.startswith(PDF_MAGIC):
        return False
    # Encrypted / totally corrupt files fail to open.
    try:
        import fitz  # PyMuPDF

        with fitz.open(stream=data, filetype="pdf") as doc:
            return doc.page_count > 0
    except Exception:
        return False


def extract_pdf(data: bytes, settings: Settings | None = None, *, ocr_func=None) -> ExtractionResult:
    """Extract text page-by-page. Uses OCR fallback for sparse pages when configured."""
    if not data.startswith(PDF_MAGIC):
        raise ValidationAppError("The uploaded file is not a valid PDF document")

    import fitz  # PyMuPDF

    settings_ocr_min = settings.ocr_min_chars_per_page if settings else 40
    if ocr_func is None and settings is not None:
        ocr_func = lambda png: ocr_image_bytes(png, settings)  # noqa: E731

    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise ValidationAppError("The PDF file is corrupted or password protected") from exc

    try:
        if doc.needs_pass:
            raise ValidationAppError("Password protected PDFs are not supported")
        if doc.page_count > MAX_PAGES:
            raise ValidationAppError(f"PDF has too many pages ({doc.page_count}); maximum is {MAX_PAGES}")
        if doc.page_count == 0:
            raise ValidationAppError("PDF contains no pages")

        pages: list[PageText] = []
        ocr_pages: list[int] = []
        warnings: list[str] = []

        for index in range(doc.page_count):
            page = doc.load_page(index)
            page_number = index + 1
            text = page.get_text("text") or ""
            text = text.replace("\x00", "")
            used_ocr = False

            if len(text.strip()) < settings_ocr_min:
                ocr_text = None
                if ocr_func is not None:
                    try:
                        pix = page.get_pixmap(dpi=OCR_DPI)
                        ocr_text = ocr_func(pix.tobytes("png"))
                    except Exception as exc:
                        logger.warning("OCR fallback failed on page %s: %s", page_number, exc)
                        ocr_text = None
                if ocr_text and len(ocr_text.strip()) > len(text.strip()):
                    text = ocr_text
                    used_ocr = True
                    ocr_pages.append(page_number)
                elif len(text.strip()) < settings_ocr_min:
                    warnings.append(f"Page {page_number} has little or no extractable text")
                    if settings is not None and settings.ocr_provider != "none":
                        warnings.append(f"OCR produced no usable text for page {page_number}")

            pages.append(
                PageText(
                    page_number=page_number,
                    text=text,
                    char_count=len(text.strip()),
                    used_ocr=used_ocr,
                )
            )

        metadata = doc.metadata or {}
        title = (metadata.get("title") or "").strip() or None
        return ExtractionResult(
            pages=pages,
            page_count=doc.page_count,
            ocr_pages=ocr_pages,
            warnings=warnings,
            title=title,
        )
    finally:
        doc.close()
