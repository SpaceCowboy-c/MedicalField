import { API_CORE_URL, TIMEOUT_MS } from "../config";

// Estrutura básica dos dados de um atendimento.
export type Atendimento = {
    id: string;
    prontuarioId: string;
    profissionalId: number;
    dataHora: string;
    localDescricao: string | null;
    queixaPrincipal: string | null;
    triagemClassificacao: string | null;
    destino: string | null;
};

export type Pessoa = {
  id: string;
  nome: string;
  cpf: string;
  dataNascimento: string;
  sexo: string;
  telefone: string;
  email: string;
};

export type Prontuario = {
  id: string;
  pessoaId: string;
  tipoSanguineo: string | null;
  alergias: string | null;
  condicoesCronicas: string | null;
  usoContinuo: string | null;
  observacoes: string | null;
};

export type Medicamento = {
  id: number;
  nome: string;
  principioAtivo: string | null;
  apresentacao: string | null;
  doseMaximaDiaMg: number | null;
  contraindicacoes: string | null;
};

// Função central para realizar requisições GET ao backend Java.
async function buscar<T>(rota: string, token: string): Promise<T> {
    const controlador = new AbortController();

    const timer = setTimeout(
        () => controlador.abort(),
        TIMEOUT_MS
    );

    try {
        const resposta = await fetch(`${API_CORE_URL}${rota}`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            signal: controlador.signal,
        });

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            throw new Error(
                dados.erro ?? `Erro ao consultar ${rota}: ${resposta.status}`
            );
        }

        return dados as T;

    } catch (erro) {
        if (erro instanceof Error && erro.name === "AbortError") {
            throw new Error("O tempo de conexão com o servidor expirou.");
        }

        if (erro instanceof Error) {
            throw erro;
        }

        throw new Error("Não foi possível conectar ao servidor.");

    } finally {
        clearTimeout(timer);
    }
}

export function buscarPessoas(token: string) {
  return buscar<Pessoa[]>("/pessoa", token);
}

export function buscarAtendimentos(token: string) {
    return buscar<Atendimento[]>("/atendimento", token);
}

export function buscarProntuarios(token: string) {
  return buscar<Prontuario[]>("/prontuario", token);
}

export function buscarMedicamentos(token: string) {
  return buscar<Medicamento[]>("/medicamento", token);
}