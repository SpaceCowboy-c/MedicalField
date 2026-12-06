from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
import config

esquema = HTTPBearer(auto_error=False)

def autenticar(cred: HTTPAuthorizationCredentials = Depends(esquema)) -> dict:
    if cred is None:
        raise HTTPException(status_code=401, detail="Token não informado")
    try:
        payload = jwt.decode(cred.credentials, config.JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado")
    return {
        "id": int(payload["sub"]),
        "perfil": payload.get("perfil"),
        "nome": payload.get("nome"),
        "token": cred.credentials,
    }