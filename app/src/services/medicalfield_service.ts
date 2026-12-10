import { API_CORE_URL, TIMEOUT_MS } from "../config";

import { Platform } from "react-native";

export const DOCS_URL = "http://localhost:8083";

export type MedicamentoAdministradoPayload = {
  medicamentoId: number;
  dose: number;
  unidade?: "mg" | "mcg" | "g" | "mL" | "UI" | null;
  via?: string | null;
  administradoEm: string;
};

export type Atendimento = {
  id: string;
  prontuarioId: string;
  dataHora: string;
  localDescricao?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  queixaPrincipal?: string | null;
  pressaoSistolica?: number | null;
  pressaoDiastolica?: number | null;
  freqCardiaca?: number | null;
  freqRespiratoria?: number | null;
  saturacaoO2?: number | null;
  temperatura?: number | null;
  glicemia?: number | null;
  glasgowOcular?: number | null;
  glasgowVerbal?: number | null;
  glasgowMotora?: number | null;
  triagemProtocolo?: "MANCHESTER" | "START" | string | null;
  triagemClassificacao?:
    | "VERMELHO"
    | "LARANJA"
    | "AMARELO"
    | "VERDE"
    | "AZUL"
    | "PRETO"
    | string
    | null;
  medicamentos?: MedicamentoAdministradoPayload[];
  procedimentos?: string | null;
  destino?: string | null;
  atualizadoEm?: string | null;
};

export type Pessoa = {
  id: string;
  nome: string;
  cpf: string | null;
  dataNascimento: string | null;
  sexo: string | null;
  telefone: string | null;
  email: string | null;
  atualizadoEm?: string | null;
};

export type Prontuario = {
  id: string;
  pessoaId: string;
  tipoSanguineo: string | null;
  alergias: string | null;
  condicoesCronicas: string | null;
  usoContinuo: string | null;
  observacoes: string | null;
  atualizadoEm?: string | null;
};

export type Medicamento = {
  id: number;
  nome: string;
  principioAtivo: string | null;
  apresentacao: string | null;
  doseMaximaDiaMg: number | null;
  contraindicacoes: string | null;
};

async function requisicao<T>(
  rota: string,
  token: string,
  metodo: "GET" | "POST" | "PUT",
  corpo?: unknown
): Promise<T> {
  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), TIMEOUT_MS);

  try {
    const resposta = await fetch(`${API_CORE_URL}${rota}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controlador.signal,
    });

    const texto = await resposta.text();
    let dados: any = {};

    if (texto) {
      try {
        dados = JSON.parse(texto);
      } catch {
        throw new Error(
          "O servidor retornou uma resposta que não é JSON. Confira a URL e a porta da API."
        );
      }
    }

    if (!resposta.ok) {
      throw new Error(
        dados.erro ||
          dados.message ||
          `Erro na requisição ${metodo} ${rota}: ${resposta.status}`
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
  return requisicao<Pessoa[]>("/pessoa", token, "GET");
}

export function criarPessoa(token: string, pessoa: Pessoa) {
  return requisicao<Pessoa>("/pessoa", token, "POST", pessoa);
}

export function buscarAtendimentos(token: string) {
  return requisicao<Atendimento[]>("/atendimento", token, "GET");
}

export function criarAtendimento(token: string, atendimento: Atendimento) {
  return requisicao<Atendimento>("/atendimento", token, "POST", atendimento);
}

export function buscarProntuarios(token: string) {
  return requisicao<Prontuario[]>("/prontuario", token, "GET");
}

export function criarProntuario(token: string, prontuario: Prontuario) {
  return requisicao<Prontuario>("/prontuario", token, "POST", prontuario);
}

export function atualizarProntuario(
  token: string,
  id: string,
  prontuario: Prontuario
) {
  return requisicao<Prontuario>(
    `/prontuario/${id}`,
    token,
    "PUT",
    prontuario
  );
}

export function buscarMedicamentos(token: string) {
  return requisicao<Medicamento[]>("/medicamento", token, "GET");
}

export async function baixarFichaPdf(
  token: string,
  atendimentoId: string
): Promise<string | Blob> {
  const resposta = await fetch(
    `${DOCS_URL}/documento/ficha/${encodeURIComponent(atendimentoId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!resposta.ok) {
    let detalhe = `Erro ao gerar PDF (${resposta.status})`;
    try {
      const json = await resposta.json();
      if (json?.detail) detalhe = String(json.detail);
    } catch {
      // ignora erro de parse se não for JSON
    }
    throw new Error(detalhe);
  }

  const blob = await resposta.blob();

  if (Platform.OS === "web") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ficha-${atendimentoId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return url;
  }

  return blob;
}

export async function enviarFichaPorEmail(
  token: string,
  atendimentoId: string,
  destinatario?: string | null
): Promise<{ enviado: boolean; destinatario: string }> {
  const body: { destinatario?: string } = {};
  if (destinatario && destinatario.trim()) {
    body.destinatario = destinatario.trim();
  }

  const resposta = await fetch(
    `${DOCS_URL}/documento/ficha/${encodeURIComponent(atendimentoId)}/email`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(
      dados?.detail || `Erro ao enviar e-mail (${resposta.status})`
    );
  }

  return dados;
}