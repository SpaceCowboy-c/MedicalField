
from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from typing import Optional
from pydantic import BaseModel

import core_client
import pdf_adapter
import auditoria
import email_adapter

from auth import autenticar


app = FastAPI(
    title="MedicalField - Documentos",
    servers=[{"url": "http://localhost:8083"}]
)

app.add_middleware(
    BaseHTTPMiddleware,
    dispatch=auditoria.auditoria
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"]
)


@app.get("/health")
def health(usuario: dict = Depends(autenticar)):
    return {
        "status": "ok",
        "servico": "docs"
    }


@app.get("/documento/ficha/{atendimento_id}")
def baixar_ficha(
    atendimento_id: str,
    usuario: dict = Depends(autenticar)
):
    try:
        ficha = core_client.buscar_ficha(
            atendimento_id,
            usuario["token"]
        )
    except core_client.CoreErro as e:
        raise HTTPException(
            status_code=e.status,
            detail=e.mensagem
        )

    # Gera o PDF
    pdf = pdf_adapter.gerar_ficha_pdf(
        ficha,
        usuario.get("nome") or "-"
    )

    # Verifica se o PDF foi gerado corretamente
    if not pdf or not pdf.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=500,
            detail="Não foi possível gerar o PDF da ficha."
        )

    print("PDF gerado:", len(pdf), "bytes")

    # Retorna o PDF para visualização no navegador
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'inline; filename="ficha-{atendimento_id}.pdf"'
            ),
            "Cache-Control": "no-cache"
        }
    )


class EmailRequest(BaseModel):
    destinatario: Optional[str] = None


@app.post("/documento/ficha/{atendimento_id}/email")
def enviar_ficha(
    atendimento_id: str,
    req: EmailRequest,
    usuario: dict = Depends(autenticar)
):
    try:
        ficha = core_client.buscar_ficha(
            atendimento_id,
            usuario["token"]
        )
    except core_client.CoreErro as e:
        raise HTTPException(
            status_code=e.status,
            detail=e.mensagem
        )

    pessoa = ficha.get("pessoa") or {}

    destino = req.destinatario or pessoa.get("email")

    if not destino or "@" not in destino:
        raise HTTPException(
            status_code=400,
            detail="Informe um destinatário (a pessoa não tem e-mail cadastrado)"
        )

    pdf = pdf_adapter.gerar_ficha_pdf(
        ficha,
        usuario.get("nome") or "-"
    )

    try:
        email_adapter.enviar_com_anexo(
            destino,
            "Ficha de Atendimento - MedicalField",
            (
                f"Olá,\n\n"
                f"Segue em anexo a ficha de atendimento de "
                f"{pessoa.get('nome', 'paciente')}.\n\n"
                f"MedicalField"
            ),
            f"ficha-{atendimento_id}.pdf",
            pdf
        )

    except email_adapter.EmailErro as e:
        raise HTTPException(
            status_code=502,
            detail=str(e)
        )

    return {
        "enviado": True,
        "destinatario": destino
    }
