
import * as SQLite from "expo-sqlite";

// Banco de dados local
export const db = SQLite.openDatabaseAsync("medicalfield.db");

// Tipo de pessoa armazenada localmente
export type PessoaLocal = {
  id: string;
  nome: string;
  cpf?: string | null;
  dataNascimento?: string | null;
  sexo?: string | null;
  telefone?: string | null;
  email?: string | null;
  atualizadoEm?: string | null;
};

// Inicializa as tabelas
export async function iniciarBanco() {
  const banco = await db;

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
  `);
}

// Salva uma pessoa no banco local
export async function salvarPessoa(pessoa: PessoaLocal) {
  const banco = await db;

  await banco.runAsync(
    `INSERT OR REPLACE INTO pessoas (
      id, nome, cpf, dataNascimento, sexo,
      telefone, email, atualizadoEm, sincronizado
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    pessoa.id,
    pessoa.nome,
    pessoa.cpf ?? null,
    pessoa.dataNascimento ?? null,
    pessoa.sexo ?? null,
    pessoa.telefone ?? null,
    pessoa.email ?? null,
    pessoa.atualizadoEm ?? new Date().toISOString()
  );
}

// Busca todas as pessoas locais
export async function buscarPessoasLocais(): Promise<PessoaLocal[]> {
  const banco = await db;

  return banco.getAllAsync<PessoaLocal>(
    "SELECT * FROM pessoas ORDER BY nome ASC"
  );
}

// Busca uma pessoa pelo ID
export async function buscarPessoaPorId(
  id: string
): Promise<PessoaLocal | null> {
  const banco = await db;

  return banco.getFirstAsync<PessoaLocal>(
    "SELECT * FROM pessoas WHERE id = ?",
    id
  );
}
