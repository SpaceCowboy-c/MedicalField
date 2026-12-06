import smtplib
from email.message import EmailMessage
import config


class EmailErro(Exception):
    pass

def enviar_com_anexo(destinatario: str, assunto: str, corpo: str,
                     nome_arquivo: str, conteudo_pdf: bytes) -> None:
    if not config.SMTP_HOST:
        raise EmailErro("SMTP não configurado")

    msg = EmailMessage()
    msg["From"] = config.SMTP_FROM
    msg["To"] = destinatario
    msg["Subject"] = assunto
    msg.set_content(corpo)
    msg.add_attachment(conteudo_pdf, maintype="application", subtype="pdf",
                       filename=nome_arquivo)

    try:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as s:
            s.starttls()
            if config.SMTP_USER:
                s.login(config.SMTP_USER, config.SMTP_PASSWORD)
            s.send_message(msg)
    except (smtplib.SMTPException, OSError) as e:
        raise EmailErro(f"Falha ao enviar e-mail: {e}")