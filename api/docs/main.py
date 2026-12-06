from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
import auditoria
from auth import autenticar

app = FastAPI(title="MedicalField - Documentos")
app.add_middleware(BaseHTTPMiddleware, dispatch=auditoria.auditoria)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/health")
def health(usuario: dict = Depends(autenticar)):
    return {"status": "ok", "servico": "docs"}