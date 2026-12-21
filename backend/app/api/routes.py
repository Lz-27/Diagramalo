from fastapi import APIRouter

from app import __version__

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health() -> dict[str, str]:
    """Comprueba que el servicio está vivo."""
    return {
        "status": "ok",
        "service": "diagramalo-backend",
        "version": __version__,
    }
