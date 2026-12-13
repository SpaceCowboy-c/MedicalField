export type EstadoRede = "ONLINE" | "OFFLINE";

export interface RedeObserver {
  aoMudarEstadoRede(anterior: EstadoRede, atual: EstadoRede): void | Promise<void>;
}

class RedeSubject {
  private estadoAtual: EstadoRede = "ONLINE";
  private observadores = new Set<RedeObserver>();

  inscrever(observer: RedeObserver): () => void {
    this.observadores.add(observer);
    return () => {
      this.observadores.delete(observer);
    };
  }

  getEstado(): EstadoRede {
    return this.estadoAtual;
  }

  notificarMudanca(novoEstado: EstadoRede) {
    if (novoEstado === this.estadoAtual) return;
    const anterior = this.estadoAtual;
    this.estadoAtual = novoEstado;

    for (const obs of this.observadores) {
      Promise.resolve(obs.aoMudarEstadoRede(anterior, novoEstado)).catch((err) => {
        console.warn("Erro ao notificar observador de rede:", err);
      });
    }
  }
}

export const redeSubject = new RedeSubject();