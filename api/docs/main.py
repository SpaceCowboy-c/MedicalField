from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Depends, FastAPI, HTTPException, Response
import core_client
import pdf_adapter
import auditoria
from auth import autenticar

app = FastAPI(title="MedicalField - Documentos")
app.add_middleware(BaseHTTPMiddleware, dispatch=auditoria.auditoria)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/health")
def health(usuario: dict = Depends(autenticar)):
    return {"status": "ok", "servico": "docs"}

@app.get("/documento/ficha/{atendimento_id}")
def baixar_ficha(atendimento_id: str, usuario: dict = Depends(autenticar)):
    try:
        ficha = core_client.buscar_ficha(atendimento_id, usuario["token"])
    except core_client.CoreErro as e:
        raise HTTPException(status_code=e.status, detail=e.mensagem)
    pdf = pdf_adapter.gerar_ficha_pdf(ficha, usuario.get("nome") or "-")
    return Response(content=pdf, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="ficha-{atendimento_id}.pdf"'})