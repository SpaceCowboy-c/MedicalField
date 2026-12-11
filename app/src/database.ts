import { Platform } from "react-native";
import * as SQLite from "expo-sqlite";

export type PessoaLocal = {
  id: string;
  nome: string;
  cpf?: string | null;
  dataNascimento?: string | null;
  sexo?: string | null;
  telefone?: string | null;
  email?: string | null;
  atualizadoEm?: string | null;
  sincronizado?: number;
};

export type ProntuarioLocal = {
  id: string;
  pessoaId: string;
  tipoSanguineo?: string | null;
  alergias?: string | null;
  condicoesCronicas?: string | null;
  usoContinuo?: string | null;
  observacoes?: string | null;
  atualizadoEm?: string | null;
  sincronizado?: number;
};

export type AtendimentoLocal = {
  id: string;
  prontuarioId: string;
  dados: Record<string, unknown>;
  sincronizado?: number;
};

export type MedicamentoLocal = {
  id: number;
  nome: string;
  miligramagem?: string | null;
  principioAtivo?: string | null;
  apresentacao?: string | null;
  sincronizado?: number;
};

type PessoaRow = PessoaLocal & { sincronizado: number };
type ProntuarioRow = ProntuarioLocal & { sincronizado: number };
type AtendimentoRow = {
  id: string;
  prontuarioId: string;
  dados: string;
  sincronizado: number;
};
type MedicamentoRow = MedicamentoLocal & { sincronizado: number };

let bancoPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let usarFallbackMemoriaWeb = false;

const memoriaPessoas = new Map<string, PessoaRow>();
const memoriaProntuarios = new Map<string, ProntuarioRow>();
const memoriaAtendimentos = new Map<string, AtendimentoRow>();
const memoriaMedicamentos = new Map<number, MedicamentoRow>();

function parseDadosSeguro(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    console.warn("Falha ao fazer JSON.parse em dados de atendimento local.");
    return {};
  }
}

function ehErroLockWebOpfs(erro: unknown): boolean {
  if (Platform.OS !== "web") return false;
  const msg = erro instanceof Error ? erro.message : String(erro ?? "");
  return (
    msg.includes("createSyncAccessHandle") ||
    msg.includes("Access Handles cannot be created") ||
    msg.includes("FileSystemFileHandle")
  );
}

async function criarTabelas(banco: SQLite.SQLiteDatabase) {
  await banco.execAsync(`
    CREATE TABLE IF NOT EXISTS pessoas (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      cpf TEXT,
      dataNascimento TEXT,
      sexo TEXT,
      telefone TEXT,
      email TEXT,
      atualizadoEm TEXT,
      sincronizado INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS prontuarios (
      id TEXT PRIMARY KEY,
      pessoaId TEXT NOT NULL,
      tipoSanguineo TEXT,
      alergias TEXT,
      condicoesCronicas TEXT,
      usoContinuo TEXT,
      observacoes TEXT,
      atualizadoEm TEXT,
      sincronizado INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS atendimentos (
      id TEXT PRIMARY KEY,
      prontuarioId TEXT NOT NULL,
      dados TEXT NOT NULL,
      sincronizado INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS medicamentos_locais (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      miligramagem TEXT,
      principioAtivo TEXT,
      apresentacao TEXT,
      sincronizado INTEGER DEFAULT 0
    );
  `);
}

async function obterBanco(): Promise<SQLite.SQLiteDatabase | null> {
  if (usarFallbackMemoriaWeb) {
    return null;
  }

  if (!bancoPromise) {
    bancoPromise = (async () => {
      console.log("A - Tentando abrir o banco");
      const instancia = await SQLite.openDatabaseAsync("medicalfield.db");
      console.log("B - Banco aberto");
      await criarTabelas(instancia);
      console.log("C - Tabelas criadas");
      return instancia;
    })().catch((erro) => {
      bancoPromise = null;
      if (ehErroLockWebOpfs(erro)) {
        console.warn(
          "OPFS bloqueado no navegador (outra aba/worker ativo). Ativando fallback em memória na Web."
        );
        usarFallbackMemoriaWeb = true;
        return null as unknown as SQLite.SQLiteDatabase;
      }
      throw erro;
    });
  }

  try {
    return await bancoPromise;
  } catch (erro) {
    if (ehErroLockWebOpfs(erro)) {
      usarFallbackMemoriaWeb = true;
      return null;
    }
    throw erro;
  }
}

async function executarComFallback<T>(
  operacaoSql: (banco: SQLite.SQLiteDatabase) => Promise<T>,
  operacaoMemoria: () => T
): Promise<T> {
  try {
    const banco = await obterBanco();
    if (!banco || usarFallbackMemoriaWeb) {
      return operacaoMemoria();
    }
    return await operacaoSql(banco);
  } catch (erro) {
    if (ehErroLockWebOpfs(erro)) {
      console.warn(
        "Erro de Access Handle no OPFS na Web. Usando fallback em memória para esta operação."
      );
      usarFallbackMemoriaWeb = true;
      return operacaoMemoria();
    }
    throw erro;
  }
}

export async function iniciarBanco() {
  await obterBanco();
}

export async function salvarPessoa(pessoa: PessoaLocal, sincronizado = 0) {
  const linha: PessoaRow = {
    id: pessoa.id,
    nome: pessoa.nome,
    cpf: pessoa.cpf ?? null,
    dataNascimento: pessoa.dataNascimento ?? null,
    sexo: pessoa.sexo ?? null,
    telefone: pessoa.telefone ?? null,
    email: pessoa.email ?? null,
    atualizadoEm: pessoa.atualizadoEm ?? new Date().toISOString(),
    sincronizado,
  };

  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        `INSERT OR REPLACE INTO pessoas (
          id, nome, cpf, dataNascimento, sexo,
          telefone, email, atualizadoEm, sincronizado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        linha.id,
        linha.nome,
        linha.cpf ?? null,
        linha.dataNascimento ?? null,
        linha.sexo ?? null,
        linha.telefone ?? null,
        linha.email ?? null,
        linha.atualizadoEm ?? new Date().toISOString(),
        linha.sincronizado
      );
    },
    () => {
      memoriaPessoas.set(linha.id, linha);
    }
  );
}

export async function buscarPessoasLocais(): Promise<PessoaLocal[]> {
  return executarComFallback(
    async (banco) =>
      banco.getAllAsync<PessoaLocal>("SELECT * FROM pessoas ORDER BY nome ASC"),
    () =>
      Array.from(memoriaPessoas.values()).sort((a, b) =>
        a.nome.localeCompare(b.nome)
      )
  );
}

export async function buscarPessoasPendentes(): Promise<PessoaLocal[]> {
  return executarComFallback(
    async (banco) =>
      banco.getAllAsync<PessoaLocal>(
        "SELECT * FROM pessoas WHERE sincronizado = 0 ORDER BY rowid ASC"
      ),
    () =>
      Array.from(memoriaPessoas.values()).filter((p) => p.sincronizado === 0)
  );
}

export async function marcarPessoaSincronizada(id: string) {
  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        "UPDATE pessoas SET sincronizado = 1 WHERE id = ?",
        id
      );
    },
    () => {
      const atual = memoriaPessoas.get(id);
      if (atual) {
        memoriaPessoas.set(id, { ...atual, sincronizado: 1 });
      }
    }
  );
}

export async function excluirPessoaLocal(id: string) {
  await executarComFallback(
    async (banco) => {
      const prontuarios = await banco.getAllAsync<{ id: string }>(
        "SELECT id FROM prontuarios WHERE pessoaId = ?",
        id
      );
      for (const pr of prontuarios) {
        await banco.runAsync(
          "DELETE FROM atendimentos WHERE prontuarioId = ?",
          pr.id
        );
      }
      await banco.runAsync("DELETE FROM prontuarios WHERE pessoaId = ?", id);
      await banco.runAsync("DELETE FROM pessoas WHERE id = ?", id);
    },
    () => {
      const prontuarioIds = Array.from(memoriaProntuarios.values())
        .filter((pr) => pr.pessoaId === id)
        .map((pr) => pr.id);

      for (const [atId, at] of memoriaAtendimentos.entries()) {
        if (prontuarioIds.includes(at.prontuarioId)) {
          memoriaAtendimentos.delete(atId);
        }
      }
      for (const prId of prontuarioIds) {
        memoriaProntuarios.delete(prId);
      }
      memoriaPessoas.delete(id);
    }
  );
}

export async function buscarPessoaPorId(
  id: string
): Promise<PessoaLocal | null> {
  return executarComFallback(
    async (banco) =>
      banco.getFirstAsync<PessoaLocal>(
        "SELECT * FROM pessoas WHERE id = ?",
        id
      ),
    () => memoriaPessoas.get(id) ?? null
  );
}

export async function salvarProntuario(
  prontuario: ProntuarioLocal,
  sincronizado = 0
) {
  const linha: ProntuarioRow = {
    id: prontuario.id,
    pessoaId: prontuario.pessoaId,
    tipoSanguineo: prontuario.tipoSanguineo ?? null,
    alergias: prontuario.alergias ?? null,
    condicoesCronicas: prontuario.condicoesCronicas ?? null,
    usoContinuo: prontuario.usoContinuo ?? null,
    observacoes: prontuario.observacoes ?? null,
    atualizadoEm: prontuario.atualizadoEm ?? new Date().toISOString(),
    sincronizado,
  };

  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        `INSERT OR REPLACE INTO prontuarios (
          id, pessoaId, tipoSanguineo, alergias,
          condicoesCronicas, usoContinuo, observacoes,
          atualizadoEm, sincronizado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        linha.id,
        linha.pessoaId,
        linha.tipoSanguineo ?? null,
        linha.alergias ?? null,
        linha.condicoesCronicas ?? null,
        linha.usoContinuo ?? null,
        linha.observacoes ?? null,
        linha.atualizadoEm ?? new Date().toISOString(),
        linha.sincronizado
      );
    },
    () => {
      memoriaProntuarios.set(linha.id, linha);
    }
  );
}

export async function buscarProntuarioPorPessoa(
  pessoaId: string
): Promise<ProntuarioLocal | null> {
  return executarComFallback(
    async (banco) =>
      banco.getFirstAsync<ProntuarioLocal>(
        "SELECT * FROM prontuarios WHERE pessoaId = ?",
        pessoaId
      ),
    () =>
      Array.from(memoriaProntuarios.values()).find(
        (p) => p.pessoaId === pessoaId
      ) ?? null
  );
}

export async function buscarProntuariosPendentes(): Promise<ProntuarioLocal[]> {
  return executarComFallback(
    async (banco) =>
      banco.getAllAsync<ProntuarioLocal>(
        "SELECT * FROM prontuarios WHERE sincronizado = 0 ORDER BY rowid ASC"
      ),
    () =>
      Array.from(memoriaProntuarios.values()).filter(
        (p) => p.sincronizado === 0
      )
  );
}

export async function marcarProntuarioSincronizado(id: string) {
  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        "UPDATE prontuarios SET sincronizado = 1 WHERE id = ?",
        id
      );
    },
    () => {
      const atual = memoriaProntuarios.get(id);
      if (atual) {
        memoriaProntuarios.set(id, { ...atual, sincronizado: 1 });
      }
    }
  );
}

export async function salvarAtendimentoLocal(
  atendimento: AtendimentoLocal,
  sincronizado = 0
) {
  const linha: AtendimentoRow = {
    id: atendimento.id,
    prontuarioId: atendimento.prontuarioId,
    dados: JSON.stringify(atendimento.dados),
    sincronizado,
  };

  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        `INSERT OR REPLACE INTO atendimentos (
          id, prontuarioId, dados, sincronizado
        ) VALUES (?, ?, ?, ?)`,
        linha.id,
        linha.prontuarioId,
        linha.dados,
        linha.sincronizado
      );
    },
    () => {
      memoriaAtendimentos.set(linha.id, linha);
    }
  );
}

export async function buscarAtendimentosLocais(): Promise<AtendimentoLocal[]> {
  return executarComFallback(
    async (banco) => {
      const resultados = await banco.getAllAsync<{
        id: string;
        prontuarioId: string;
        dados: string;
        sincronizado: number;
      }>(
        "SELECT id, prontuarioId, dados, sincronizado FROM atendimentos ORDER BY rowid DESC"
      );

      return resultados.map((item) => ({
        id: item.id,
        prontuarioId: item.prontuarioId,
        dados: parseDadosSeguro(item.dados),
        sincronizado: item.sincronizado,
      }));
    },
    () =>
      Array.from(memoriaAtendimentos.values())
        .reverse()
        .map((item) => ({
          id: item.id,
          prontuarioId: item.prontuarioId,
          dados: parseDadosSeguro(item.dados),
          sincronizado: item.sincronizado,
        }))
  );
}

export async function buscarAtendimentosPendentes(): Promise<AtendimentoLocal[]> {
  return executarComFallback(
    async (banco) => {
      const resultados = await banco.getAllAsync<{
        id: string;
        prontuarioId: string;
        dados: string;
        sincronizado: number;
      }>(
        `SELECT id, prontuarioId, dados, sincronizado
         FROM atendimentos
         WHERE sincronizado = 0
         ORDER BY rowid ASC`
      );

      return resultados.map((item) => ({
        id: item.id,
        prontuarioId: item.prontuarioId,
        dados: parseDadosSeguro(item.dados),
        sincronizado: item.sincronizado,
      }));
    },
    () =>
      Array.from(memoriaAtendimentos.values())
        .filter((item) => item.sincronizado === 0)
        .map((item) => ({
          id: item.id,
          prontuarioId: item.prontuarioId,
          dados: parseDadosSeguro(item.dados),
          sincronizado: item.sincronizado,
        }))
  );
}

export async function marcarAtendimentoSincronizado(id: string) {
  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        "UPDATE atendimentos SET sincronizado = 1 WHERE id = ?",
        id
      );
    },
    () => {
      const atual = memoriaAtendimentos.get(id);
      if (atual) {
        memoriaAtendimentos.set(id, { ...atual, sincronizado: 1 });
      }
    }
  );
}

export async function salvarMedicamentoLocal(
  medicamento: MedicamentoLocal,
  sincronizado = 0
) {
  const linha: MedicamentoRow = {
    id: medicamento.id,
    nome: medicamento.nome,
    miligramagem: medicamento.miligramagem ?? null,
    principioAtivo: medicamento.principioAtivo ?? null,
    apresentacao:
      medicamento.apresentacao ?? medicamento.miligramagem ?? null,
    sincronizado,
  };

  await executarComFallback(
    async (banco) => {
      await banco.runAsync(
        `INSERT OR REPLACE INTO medicamentos_locais (
          id, nome, miligramagem, principioAtivo, apresentacao, sincronizado
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        linha.id,
        linha.nome,
        linha.miligramagem ?? null,
        linha.principioAtivo ?? null,
        linha.apresentacao ?? null,
        linha.sincronizado
      );
    },
    () => {
      memoriaMedicamentos.set(linha.id, linha);
    }
  );
}

export async function buscarMedicamentosLocais(): Promise<MedicamentoLocal[]> {
  return executarComFallback(
    async (banco) =>
      banco.getAllAsync<MedicamentoLocal>(
        "SELECT * FROM medicamentos_locais ORDER BY nome ASC"
      ),
    () =>
      Array.from(memoriaMedicamentos.values()).sort((a, b) =>
        a.nome.localeCompare(b.nome)
      )
  );
}
