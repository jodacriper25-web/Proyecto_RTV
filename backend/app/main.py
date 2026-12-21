"""Aplicación FastAPI.

Desarrollo (accesible desde el celular en la misma red Wi-Fi):
    .venv\\Scripts\\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
Documentación interactiva: http://localhost:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.v1.routes import router
from .schemas.response import VERSION_API

app = FastAPI(
    title="RTV-Sim API",
    description="Simulación de eventos discretos de un centro de revisión técnica vehicular "
    "(caja, inspección visual, frenos, gases) con abandono, bloqueo y comparación de escenarios.",
    version=VERSION_API,
)

# La app móvil (Expo) y el navegador de desarrollo llaman desde otros orígenes.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(router)
