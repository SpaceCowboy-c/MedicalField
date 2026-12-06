import time
from datetime import datetime, timezone
import jwt
from fastapi import Request
import config
import db

def _profissional_id(request: Request):
    cab = request.headers.get("authorization", "")
    if cab.startswith("Bearer "):
        try:
            return int(jwt.decode(cab[7:], config.JWT_SECRET, algorithms=["HS256"])["sub"])
        except Exception:
            return None
    return None

async def auditoria(request: Request, call_next):
    inicio = time.time()
    data_hora = datetime.now(timezone.utc)
    resposta = await call_next(request)
    try:
        with db.conectar() as con, con.cursor() as cur:
            cur.execute(
                """INSERT INTO log_acesso
                   (data_hora, ip_cliente, profissional_id, metodo, rota, status_code, tempo_ms, servico)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,'docs')""",
                (data_hora, request.client.host if request.client else None,
                 _profissional_id(request), request.method, request.url.path,
                 resposta.status_code, int((time.time() - inicio) * 1000)))
    except Exception as e:
        print("Falha ao gravar log:", e)   # o log nunca derruba a requisição
    return resposta