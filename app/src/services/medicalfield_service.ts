import { API_CORE_URL, API_DOCS_URL, TIMEOUT_MS } from "../config";
import { Platform } from "react-native";

export const DOCS_URL = API_DOCS_URL;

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
  sexo: "M" | "F" | "O" | string | null;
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
  metodo: "GET" | "POST" | "PUT" | "DELETE",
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

    if (resposta.status === 401) {
      throw new Error(
        "Sessão expirada (401). Clique em Sair e faça login novamente."
      );
    }

    if (resposta.status === 204) {
      return undefined as T;
    }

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

export async function excluirPessoa(token: string, id: string): Promise<void> {
  await requisicao<void>(`/pessoa/${encodeURIComponent(id)}`, token, "DELETE");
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
  return requisicao<Prontuario>(`/prontuario/${id}`, token, "PUT", prontuario);
}

export function buscarMedicamentos(token: string) {
  return requisicao<Medicamento[]>("/medicamento", token, "GET");
}

export type CriarMedicamentoPayload = {
  nome: string;
  principioAtivo?: string | null;
  apresentacao?: string | null;
  doseMaximaDiaMg?: number | null;
  contraindicacoes?: string | null;
};

export function criarMedicamento(
  token: string,
  medicamento: CriarMedicamentoPayload
) {
  return requisicao<Medicamento>(
    "/medicamento",
    token,
    "POST",
    medicamento
  );
}


export async function baixarFichaPdf(
  token: string,
  atendimentoId: string
): Promise<string | Blob> {
  // Na Web, abre uma nova aba antes do await para evitar bloqueio de pop-up.
  const novaAba =
    Platform.OS === "web" && typeof window !== "undefined"
      ? window.open("", "_blank")
      : null;

  try {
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
        // Ignora erro de parse.
      }

      throw new Error(detalhe);
    }

    const blob = await resposta.blob();

    if (blob.size === 0 || blob.type !== "application/pdf") {
      throw new Error("O servidor não retornou um PDF válido.");
    }

    if (Platform.OS === "web") {
      const url = URL.createObjectURL(blob);

      if (novaAba) {
        novaAba.location.href = url;
      } else {
        URL.revokeObjectURL(url);
        throw new Error(
          "Não foi possível abrir o PDF. Permita pop-ups no navegador."
        );
      }

      // Mantém a URL disponível enquanto o visualizador estiver aberto.
      return url;
    }

    return blob;
  } catch (erro) {
    novaAba?.close();
    throw erro;
  }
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

export function gerarPdfOfflineWeb(dados: {
  pacienteNome: string;
  pacienteCpf?: string | null;
  atendimentoId: string;
  dataHora?: string | null;
  localDescricao?: string | null;
  queixaPrincipal?: string | null;
  pressao?: string | null;
  freqCardiaca?: number | null;
  saturacaoO2?: number | null;
  temperatura?: number | null;
  triagemClassificacao?: string | null;
  medicamentos?: string | null;
  procedimentos?: string | null;
  destino?: string | null;
}) {
  if (Platform.OS !== "web" || typeof window === "undefined") {
    throw new Error("Geração de PDF offline disponível na versão Web.");
  }

  const janela = window.open("", "_blank", "width=820,height=900");
  if (!janela) {
    throw new Error("Permita pop-ups no navegador para gerar o PDF offline.");
  }

  janela.document.write(`
    <!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <title>Ficha de Atendimento - ${dados.pacienteNome}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 32px; color: #222; }
          h1 { color: #E27B1D; margin-bottom: 4px; }
          .sub { color: #666; font-size: 13px; margin-bottom: 24px; }
          .bloco { border: 1px solid #ddd; border-radius: 8px; padding: 14px; margin-bottom: 14px; }
          .bloco h2 { margin: 0 0 8px 0; font-size: 15px; color: #333; }
          p { margin: 4px 0; font-size: 14px; }
        </style>
      </head>
      <body>
        <h1>MedicalField — Ficha de Atendimento</h1>
        <div class="sub">Gerado em Modo Offline • ID: ${dados.atendimentoId}</div>

        <div class="bloco">
          <h2>Paciente</h2>
          <p><strong>Nome:</strong> ${dados.pacienteNome}</p>
          <p><strong>CPF:</strong> ${dados.pacienteCpf || "Não informado"}</p>
          <p><strong>Data/Hora:</strong> ${dados.dataHora || "Não informado"}</p>
          <p><strong>Local:</strong> ${dados.localDescricao || "Não informado"}</p>
        </div>

        <div class="bloco">
          <h2>Avaliação e Sinais Vitais</h2>
          <p><strong>Queixa principal:</strong> ${dados.queixaPrincipal || "Não informada"}</p>
          <p><strong>Classificação de risco:</strong> ${dados.triagemClassificacao || "Não informada"}</p>
          <p><strong>Pressão arterial:</strong> ${dados.pressao || "Não informada"}</p>
          <p><strong>FC:</strong> ${dados.freqCardiaca ?? "—"} bpm | <strong>SpO2:</strong> ${dados.saturacaoO2 ?? "—"}% | <strong>Temp:</strong> ${dados.temperatura ?? "—"} °C</p>
        </div>

        <div class="bloco">
          <h2>Conduta</h2>
          <p><strong>Medicamentos:</strong> ${dados.medicamentos || "Nenhum"}</p>
          <p><strong>Procedimentos:</strong> ${dados.procedimentos || "Nenhum"}</p>
          <p><strong>Destino:</strong> ${dados.destino || "Não informado"}</p>
        </div>
      </body>
    </html>
  `);

  janela.document.close();
  janela.focus();
  setTimeout(() => janela.print(), 300);
}

export function enviarEmailOfflineWeb(
  destinatario: string,
  dados: {
    pacienteNome: string;
    dataHora?: string | null;
    queixaPrincipal?: string | null;
    triagemClassificacao?: string | null;
    procedimentos?: string | null;
    destino?: string | null;
  }
) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;

  const assunto = encodeURIComponent(
    `Ficha de Atendimento - ${dados.pacienteNome}`
  );
  const corpo = encodeURIComponent(
    [
      `Paciente: ${dados.pacienteNome}`,
      `Data/Hora: ${dados.dataHora || "Não informado"}`,
      `Classificação: ${dados.triagemClassificacao || "Não informada"}`,
      `Queixa principal: ${dados.queixaPrincipal || "Não informada"}`,
      `Procedimentos: ${dados.procedimentos || "Nenhum"}`,
      `Destino: ${dados.destino || "Não informado"}`,
    ].join("\n")
  );

  window.location.href = `mailto:${encodeURIComponent(
    destinatario.trim()
  )}?subject=${assunto}&body=${corpo}`;
}