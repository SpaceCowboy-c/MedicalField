import jwt
from fastapi import Header, HTTPException
import config

def autenticar(authorization: str = Header(default="")) -> dict:
    partes = authorization.split(" ")
    if len(partes) != 2 or partes[0] != "Bearer":
        raise HTTPException(status_code=401, detail="Token não informado")
    try:
        payload = jwt.decode(partes[1], config.JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado")
    return {
        "id": int(payload["sub"]),
        "perfil": payload.get("perfil"),
        "nome": payload.get("nome"),
        "token": partes[1],   # repassado ao Core
    }