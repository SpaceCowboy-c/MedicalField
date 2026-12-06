import os
from dotenv import load_dotenv

# override=True: o .env vale mais que variáveis antigas do Windows
load_dotenv(override=True)

def _obrigatoria(nome: str) -> str:
    v = os.getenv(nome)
    if not v:
        raise RuntimeError(f"Variável de ambiente ausente: {nome}")
    return v

JWT_SECRET = _obrigatoria("JWT_SECRET")
DB_PASSWORD = _obrigatoria("DB_PASSWORD")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = _obrigatoria("DB_NAME")
DB_USER = _obrigatoria("DB_USER")
CORE_URL = os.getenv("CORE_URL", "http://localhost:8081")
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "2525"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", "ficha@medicalfield.com")