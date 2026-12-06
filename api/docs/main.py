from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Depends, FastAPI, HTTPException, Response
import core_client
import pdf_adapter
import auditoria
from auth import autenticar
from typing import Optional
from pydantic import BaseModel, EmailStr
import email_adapter

app = FastAPI(title="MedicalField - Documentos",
              servers=[{"url": "http://localhost:8083"}])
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

class EmailRequest(BaseModel):
    destinatario: Optional[str] = None

@app.post("/documento/ficha/{atendimento_id}/email")
def enviar_ficha(atendimento_id: str, req: EmailRequest,
                 usuario: dict = Depends(autenticar)):
    try:
        ficha = core_client.buscar_ficha(atendimento_id, usuario["token"])
    except core_client.CoreErro as e:
        raise HTTPException(status_code=e.status, detail=e.mensagem)

    pessoa = ficha.get("pessoa") or {}
    destino = req.destinatario or pessoa.get("email")
    if not destino or "@" not in destino:
        raise HTTPException(status_code=400,
                            detail="Informe um destinatário (a pessoa não tem e-mail cadastrado)")

    pdf = pdf_adapter.gerar_ficha_pdf(ficha, usuario.get("nome") or "-")
    try:
        email_adapter.enviar_com_anexo(
            destino, "Ficha de Atendimento - MedicalField",
            f"Olá,\n\nSegue em anexo a ficha de atendimento de {pessoa.get('nome', 'paciente')}.\n\nMedicalField",
            f"ficha-{atendimento_id}.pdf", pdf)
    except email_adapter.EmailErro as e:
        raise HTTPException(status_code=502, detail=str(e))
    return {"enviado": True, "destinatario": destino}