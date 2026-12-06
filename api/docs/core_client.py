import httpx
import config

class CoreErro(Exception):
    def __init__(self, status: int, mensagem: str):
        self.status = status
        self.mensagem = mensagem

def buscar_ficha(atendimento_id: str, token: str) -> dict:
    """Chama GET /atendimento/ficha/{id} no Core com o token do usuário."""
    try:
        r = httpx.get(
            f"{config.CORE_URL}/atendimento/ficha/{atendimento_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10,
        )
    except httpx.HTTPError:
        raise CoreErro(502, "Core indisponível")
    if r.status_code == 404:
        raise CoreErro(404, "Atendimento não encontrado")
    if r.status_code != 200:
        raise CoreErro(502, f"Core respondeu {r.status_code}")
    return r.json()