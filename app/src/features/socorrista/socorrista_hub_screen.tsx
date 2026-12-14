import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
} from "react-native";

import * as Crypto from "expo-crypto";

import { Profissional } from "../../services/auth_service";
import {
  Pessoa,
  buscarPessoas,
  criarPessoa,
  excluirPessoa,
  buscarProntuarios,
  criarProntuario,
  atualizarProntuario,
  buscarAtendimentos,
  criarAtendimento,
  buscarMedicamentos,
  criarMedicamento,
} from "../../services/medicalfield_service";

import {
  PessoaLocal,
  salvarPessoa,
  buscarPessoasLocais,
  excluirPessoaLocal,
  removerPessoasSincronizadasAusentes,
  buscarProntuarioPorPessoa,
  salvarProntuario,
  buscarAtendimentosLocais,
  salvarAtendimentoLocal,
  buscarMedicamentosPendentes,
  confirmarMedicamentoSincronizado,
  atualizarCatalogoMedicamentosLocais,
} from "../../database";

import PacienteDetalhesScreen from "./pacientes_detalhes.screen";

type Props = {
  profissional: Profissional;
  token: string;
  aoSair: () => void;
};
//este é o contrato do ouvinte. Quem quiser ser avisado precisa ter este método, que recebe se ficou offline ou não.
type ObserverRede = {
  notificarMudancaRede: (offline: boolean) => void;
};

//listeners é a lista de ouvintes inscritos."
//"inscrever adiciona um ouvinte na lista e devolve uma função para sair dela."
//"alterarModo percorre a lista e avisa cada ouvinte. É a linha que faz o Observer funcionar."
class MonitorRede {
  private listeners = new Set<ObserverRede>();

  inscrever(observer: ObserverRede) {
    this.listeners.add(observer);
    return () => {
      this.listeners.delete(observer);
    };
  }

  alterarModo(offline: boolean) {
    this.listeners.forEach((observer) => observer.notificarMudancaRede(offline));
  }
}

function gerarIdSeguro(): string {
  if (typeof Crypto.randomUUID === "function") {
    return Crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizarDataNascimento(valor?: string | null): string | null {
  if (!valor) return null;
  const limpo = valor.trim();
  if (!limpo) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(limpo)) {
    return limpo;
  }

  const partesBr = limpo.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (partesBr) {
    const [, dia, mes, ano] = partesBr;
    return `${ano}-${mes}-${dia}`;
  }

  return limpo;
}

function normalizarSexo(valor?: string | null): "M" | "F" | "O" | null {
  if (!valor) return null;
  const limpo = valor.trim().toUpperCase();
  if (limpo === "M" || limpo === "F" || limpo === "O") {
    return limpo;
  }
  if (limpo.startsWith("M")) return "M";
  if (limpo.startsWith("F")) return "F";
  if (limpo.startsWith("O")) return "O";
  return null;
}

function normalizarProtocolo(valor: unknown): "MANCHESTER" | "START" {
  const s = String(valor ?? "")
    .trim()
    .toUpperCase();
  if (s === "START") return "START";
  return "MANCHESTER";
}

function normalizarClassificacao(
  valor: unknown
): "VERMELHO" | "LARANJA" | "AMARELO" | "VERDE" | "AZUL" | "PRETO" {
  const s = String(valor ?? "")
    .trim()
    .toUpperCase();
  if (
    s === "VERMELHO" ||
    s === "LARANJA" ||
    s === "AMARELO" ||
    s === "VERDE" ||
    s === "AZUL" ||
    s === "PRETO"
  ) {
    return s;
  }
  return "VERDE";
}

function montarPessoaRequest(p: PessoaLocal): Pessoa {
  return {
    id: p.id,
    nome: p.nome.trim(),
    cpf: p.cpf?.trim() || null,
    dataNascimento: normalizarDataNascimento(p.dataNascimento),
    sexo: normalizarSexo(p.sexo),
    telefone: p.telefone?.trim() || null,
    email: p.email?.trim() || null,
    atualizadoEm: p.atualizadoEm || new Date().toISOString(),
  };
}

function soDigitos(valor?: string | null): string {
  return (valor ?? "").replace(/\D/g, "").trim();
}

export default function SocorristaHubScreen({
  profissional,
  token,
  aoSair,
}: Props) {
  const [pacientes, setPacientes] = useState<PessoaLocal[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [statusSync, setStatusSync] = useState<string | null>(null);

  const [modoOffline, setModoOffline] = useState(false);
  const monitorRedeRef = useRef<MonitorRede>(new MonitorRede());

  const [idsExcluidos, setIdsExcluidos] = useState<Set<string>>(new Set());
  const [idsRecemCriados, setIdsRecemCriados] = useState<Set<string>>(
    new Set()
  );

  const [pacienteSelecionado, setPacienteSelecionado] =
    useState<PessoaLocal | null>(null);

  const [modalNovo, setModalNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [sexo, setSexo] = useState<"M" | "F" | "O">("M");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  async function carregarPacientes(
    excluidosAtuais: Set<string> = idsExcluidos,
    criadosAtuais: Set<string> = idsRecemCriados,
    manterSelecao = false,
    forcarOnline = false
  ) {
    try {
      setCarregando(true);

      const offlineEfetivo = forcarOnline ? false : modoOffline;

      const locais = (await buscarPessoasLocais()).filter(
        (p) => !excluidosAtuais.has(p.id)
      );

      let combinados: PessoaLocal[] = [...locais];

      if (!offlineEfetivo && token) {
        try {
          const remotos = await buscarPessoas(token);
          const remotosFiltrados = remotos.filter(
            (r) => !excluidosAtuais.has(r.id)
          );

          await removerPessoasSincronizadasAusentes(
            remotosFiltrados.map((r) => r.id)
          );

          const locaisAtualizados = (await buscarPessoasLocais()).filter(
            (p) => !excluidosAtuais.has(p.id)
          );

          const mapa = new Map<string, PessoaLocal>();

          for (const loc of locaisAtualizados) {
            mapa.set(loc.id, loc);
          }

          for (const rem of remotosFiltrados) {
            const existenteLocal = mapa.get(rem.id);

            if (existenteLocal && existenteLocal.sincronizado === 0) {
              continue;
            }

            if (!existenteLocal && criadosAtuais.has(rem.id)) {
              continue;
            }

            const pessoaConvertida: PessoaLocal = {
              id: rem.id,
              nome: rem.nome,
              cpf: rem.cpf ?? null,
              dataNascimento: rem.dataNascimento ?? null,
              sexo: rem.sexo ?? null,
              telefone: rem.telefone ?? null,
              email: rem.email ?? null,
              atualizadoEm: rem.atualizadoEm ?? new Date().toISOString(),
              sincronizado: 1,
            };

            await salvarPessoa(pessoaConvertida, 1);
            mapa.set(rem.id, pessoaConvertida);
          }

          combinados = Array.from(mapa.values());
        } catch (erroApi) {
          console.warn(
            "API indisponível ou erro ao buscar pessoas; usando dados locais:",
            erroApi
          );
          combinados = locais;
        }
      }

      combinados.sort((a, b) => a.nome.localeCompare(b.nome));
      setPacientes(combinados);

      if (manterSelecao && pacienteSelecionado) {
        if (excluidosAtuais.has(pacienteSelecionado.id)) {
          setPacienteSelecionado(null);
        } else {
          const atualizado = combinados.find(
            (item) => item.id === pacienteSelecionado.id
          );
          if (atualizado) {
            setPacienteSelecionado(atualizado);
          }
        }
      }
    } finally {
      setCarregando(false);
    }
  }

  async function handleSincronizar(forcarOnline = false) {
    if (modoOffline && !forcarOnline) {
      setStatusSync(
        "Está em Modo Offline. Os dados serão sincronizados após ficar online."
      );
      return;
    }

    if (sincronizando) return;

    const falhas: string[] = [];

    try {
      setSincronizando(true);
      setStatusSync(null);

      const mapaPessoaIdServidor = new Map<string, string>();
      let pessoasServidorCache: Pessoa[] | null = null;

      async function obterPessoasServidor(): Promise<Pessoa[]> {
        if (pessoasServidorCache) return pessoasServidorCache;
        const lista = await buscarPessoas(token);
        pessoasServidorCache = Array.isArray(lista) ? lista : [];
        return pessoasServidorCache;
      }

      const pessoasLocais = (await buscarPessoasLocais()).filter(
        (p) => !idsExcluidos.has(p.id)
      );

      for (const p of pessoasLocais) {
        mapaPessoaIdServidor.set(p.id, p.id);

        if (p.sincronizado !== 1) {
          const payloadPessoa = montarPessoaRequest(p);
          try {
            const criada = await criarPessoa(token, payloadPessoa);
            const idFinal = criada?.id || payloadPessoa.id;
            mapaPessoaIdServidor.set(p.id, idFinal);

            await salvarPessoa(
              {
                ...p,
                id: idFinal,
                dataNascimento: payloadPessoa.dataNascimento,
                sexo: payloadPessoa.sexo,
                sincronizado: 1,
              },
              1
            );
          } catch (erroPessoa) {
            let recuperada = false;
            const cpfLocal = soDigitos(payloadPessoa.cpf);
            if (cpfLocal) {
              try {
                const remotos = await obterPessoasServidor();
                const existentePorCpf = remotos.find(
                  (r) => soDigitos(r.cpf) === cpfLocal
                );
                if (existentePorCpf) {
                  mapaPessoaIdServidor.set(p.id, existentePorCpf.id);
                  await salvarPessoa(
                    {
                      ...p,
                      id: existentePorCpf.id,
                      nome: existentePorCpf.nome || p.nome,
                      cpf: existentePorCpf.cpf ?? p.cpf ?? null,
                      dataNascimento:
                        existentePorCpf.dataNascimento ??
                        payloadPessoa.dataNascimento,
                      sexo: existentePorCpf.sexo ?? payloadPessoa.sexo,
                      telefone: existentePorCpf.telefone ?? p.telefone ?? null,
                      email: existentePorCpf.email ?? p.email ?? null,
                      sincronizado: 1,
                    },
                    1
                  );
                  recuperada = true;
                }
              } catch {}
            }

            if (!recuperada) {
              const msg =
                erroPessoa instanceof Error
                  ? erroPessoa.message
                  : String(erroPessoa);
              falhas.push(`Pessoa "${p.nome}": ${msg}`);
            }
          }
        }
      }

      let prontuariosApi: Array<{ id: string; pessoaId?: string }> = [];
      try {
        prontuariosApi = await buscarProntuarios(token);
      } catch (erroBuscaPr) {
        console.warn("Falha ao buscar prontuários da API:", erroBuscaPr);
      }

      const idsProntuariosSincronizados = new Set<string>(
        prontuariosApi.map((item) => item.id)
      );
      const mapaProntuarioPorPessoa = new Map<string, string>();
      for (const item of prontuariosApi) {
        if (item.pessoaId && item.id) {
          mapaProntuarioPorPessoa.set(item.pessoaId, item.id);
        }
      }

      for (const p of pessoasLocais) {
        const pessoaIdAlvo = mapaPessoaIdServidor.get(p.id) || p.id;
        const prLocal =
          (await buscarProntuarioPorPessoa(p.id)) ||
          (pessoaIdAlvo !== p.id
            ? await buscarProntuarioPorPessoa(pessoaIdAlvo)
            : null);

        if (prLocal) {
          const prAtualizadoLocal = {
            ...prLocal,
            pessoaId: pessoaIdAlvo,
          };

          try {
            const payloadPr = {
              id: prAtualizadoLocal.id,
              pessoaId: pessoaIdAlvo,
              tipoSanguineo: prAtualizadoLocal.tipoSanguineo ?? null,
              alergias: prAtualizadoLocal.alergias ?? null,
              condicoesCronicas: prAtualizadoLocal.condicoesCronicas ?? null,
              usoContinuo: prAtualizadoLocal.usoContinuo ?? null,
              observacoes: prAtualizadoLocal.observacoes ?? null,
              atualizadoEm:
                prAtualizadoLocal.atualizadoEm ?? new Date().toISOString(),
            };

            if (idsProntuariosSincronizados.has(prAtualizadoLocal.id)) {
              await atualizarProntuario(token, prAtualizadoLocal.id, payloadPr);
            } else {
              await criarProntuario(token, payloadPr);
            }

            await salvarProntuario({ ...prAtualizadoLocal, sincronizado: 1 }, 1);
            idsProntuariosSincronizados.add(prAtualizadoLocal.id);
            mapaProntuarioPorPessoa.set(pessoaIdAlvo, prAtualizadoLocal.id);
          } catch (erroPr) {
            const msg =
              erroPr instanceof Error ? erroPr.message : String(erroPr);
            falhas.push(`Prontuário (${prAtualizadoLocal.id}): ${msg}`);
          }
        }
      }

      let idsAtendimentosApi = new Set<string>();
      try {
        const atendimentosApi = await buscarAtendimentos(token);
        idsAtendimentosApi = new Set(atendimentosApi.map((a) => a.id));
      } catch (erroBuscaAt) {
        console.warn("Falha ao buscar atendimentos da API:", erroBuscaAt);
      }

      const atendimentosLocais = await buscarAtendimentosLocais();
      for (const at of atendimentosLocais) {
        if (at.sincronizado !== 1 && !idsAtendimentosApi.has(at.id)) {
          try {
            const d = (at.dados || {}) as Record<string, any>;
            const pessoaIdOrigem = (d.pessoaId as string) || "";
            const pessoaIdFinal =
              mapaPessoaIdServidor.get(pessoaIdOrigem) || pessoaIdOrigem;

            let prontuarioRefId =
              at.prontuarioId || (d.prontuarioId as string) || "";

            if (
              !prontuarioRefId &&
              pessoaIdFinal &&
              mapaProntuarioPorPessoa.has(pessoaIdFinal)
            ) {
              prontuarioRefId = mapaProntuarioPorPessoa.get(pessoaIdFinal)!;
            }

            if (
              prontuarioRefId &&
              !idsProntuariosSincronizados.has(prontuarioRefId)
            ) {
              const prLocalRef = pessoaIdOrigem
                ? (await buscarProntuarioPorPessoa(pessoaIdOrigem)) ||
                  (pessoaIdFinal !== pessoaIdOrigem
                    ? await buscarProntuarioPorPessoa(pessoaIdFinal)
                    : null)
                : null;

              await criarProntuario(token, {
                id: prontuarioRefId,
                pessoaId: pessoaIdFinal,
                tipoSanguineo: prLocalRef?.tipoSanguineo ?? null,
                alergias: prLocalRef?.alergias ?? null,
                condicoesCronicas: prLocalRef?.condicoesCronicas ?? null,
                usoContinuo: prLocalRef?.usoContinuo ?? null,
                observacoes: prLocalRef?.observacoes ?? null,
                atualizadoEm:
                  prLocalRef?.atualizadoEm ?? new Date().toISOString(),
              });

              if (prLocalRef) {
                await salvarProntuario(
                  { ...prLocalRef, pessoaId: pessoaIdFinal, sincronizado: 1 },
                  1
                );
              }
              idsProntuariosSincronizados.add(prontuarioRefId);
            }

            const triagemProto = normalizarProtocolo(d.triagemProtocolo);
            const triagemClass = normalizarClassificacao(d.triagemClassificacao);
            const medsValidos = Array.isArray(d.medicamentos)
              ? d.medicamentos.filter(
                  (m: any) =>
                    m &&
                    Number(m.medicamentoId ?? m.medicamento_id) > 0 &&
                    Number(m.dose) > 0
                )
              : [];

            await criarAtendimento(token, {
              id: at.id,
              prontuarioId: prontuarioRefId,
              dataHora: d.dataHora ?? new Date().toISOString(),
              localDescricao: d.localDescricao ?? null,
              queixaPrincipal: d.queixaPrincipal ?? null,
              pressaoSistolica: d.pressaoSistolica ?? null,
              pressaoDiastolica: d.pressaoDiastolica ?? null,
              freqCardiaca: d.freqCardiaca ?? null,
              freqRespiratoria: d.freqRespiratoria ?? null,
              saturacaoO2: d.saturacaoO2 ?? null,
              temperatura: d.temperatura ?? null,
              glicemia: d.glicemia ?? null,
              glasgowOcular: d.glasgowOcular ?? null,
              glasgowVerbal: d.glasgowVerbal ?? null,
              glasgowMotora: d.glasgowMotora ?? null,
              triagemProtocolo: triagemProto,
              triagemClassificacao: triagemClass,
              medicamentos: medsValidos.length > 0 ? medsValidos : undefined,
              procedimentos: d.procedimentos ?? null,
              destino: d.destino ?? null,
              atualizadoEm: d.atualizadoEm ?? new Date().toISOString(),
            });

            await salvarAtendimentoLocal(
              {
                ...at,
                prontuarioId: prontuarioRefId,
                dados: {
                  ...d,
                  pessoaId: pessoaIdFinal,
                  prontuarioId: prontuarioRefId,
                  triagemProtocolo: triagemProto,
                  triagemClassificacao: triagemClass,
                  medicamentos: medsValidos,
                },
                sincronizado: 1,
              },
              1
            );
          } catch (erroAtendimento) {
            const msg =
              erroAtendimento instanceof Error
                ? erroAtendimento.message
                : String(erroAtendimento);
            falhas.push(`Atendimento (${at.id}): ${msg}`);
          }
        }
      }

      const medicamentosPendentes = await buscarMedicamentosPendentes();
      for (const medicamento of medicamentosPendentes) {
        try {
          const resposta = await criarMedicamento(token, {
            nome: medicamento.nome,
            principioAtivo: medicamento.principioAtivo ?? null,
            apresentacao:
              medicamento.apresentacao ??
              medicamento.miligramagem ??
              null,
          });

          await confirmarMedicamentoSincronizado(medicamento.id, {
            id: resposta.id,
            nome: resposta.nome,
            principioAtivo: resposta.principioAtivo ?? null,
            apresentacao: resposta.apresentacao ?? null,
            miligramagem: resposta.apresentacao ?? null,
            sincronizado: 1,
          });
        } catch (erroMedicamento) {
          console.error(
            `Erro ao sincronizar medicamento "${medicamento.nome}":`,
            erroMedicamento
          );
        }
      }

      try {
        const medsApi = await buscarMedicamentos(token);
        if (Array.isArray(medsApi)) {
          const medicamentosApi = medsApi.map((m) => ({
            id: m.id,
            nome: m.nome,
            principioAtivo: m.principioAtivo ?? null,
            apresentacao: m.apresentacao ?? null,
            miligramagem: m.apresentacao ?? null,
            sincronizado: 1,
          }));

          await atualizarCatalogoMedicamentosLocais(medicamentosApi);
        }
      } catch (erroCatalogo) {
        console.warn(
          "Falha ao atualizar catálogo. Os medicamentos locais foram preservados:",
          erroCatalogo
        );
      }

      await carregarPacientes(idsExcluidos, idsRecemCriados, true, forcarOnline);

      if (falhas.length > 0) {
        setStatusSync(`Sincronizado com avisos: ${falhas.join(" | ")}`);
      } else {
        setStatusSync("Dados e medicamentos sincronizados com o servidor.");
      }
    } catch (erro) {
      setStatusSync(
        erro instanceof Error
          ? `Falha na sincronização: ${erro.message}`
          : "Falha ao sincronizar dados."
      );
    } finally {
      setSincronizando(false);
    }
  }

  async function alternarModoOffline() {
    const proximoOffline = !modoOffline;
    setModoOffline(proximoOffline);
    monitorRedeRef.current.alterarModo(proximoOffline);
  }

  useEffect(() => {
    const desinscrever = monitorRedeRef.current.inscrever({
      notificarMudancaRede: async (offline) => {
        if (offline) {
          setStatusSync(
            "Modo Offline ativado. Novos cadastros e atendimentos serão salvos localmente."
          );
          await carregarPacientes(idsExcluidos, idsRecemCriados, true, false);
        } else {
          setStatusSync("Modo Online ativado. Sincronizando dados...");
          await handleSincronizar(true);
        }
      },
    });

    return desinscrever;
  }, [idsExcluidos, idsRecemCriados, token, pacienteSelecionado]);

  useEffect(() => {
    carregarPacientes();
  }, []);

  async function handleSalvarNovoPaciente() {
    if (!nome.trim()) {
      Alert.alert("Atenção", "Informe o nome do paciente.");
      return;
    }

    try {
      setSalvando(true);

      const idGerado = gerarIdSeguro();
      const agora = new Date().toISOString();

      const novaPessoaLocal: PessoaLocal = {
        id: idGerado,
        nome: nome.trim(),
        cpf: cpf.trim() || null,
        dataNascimento: normalizarDataNascimento(dataNascimento),
        sexo: normalizarSexo(sexo) ?? "M",
        telefone: telefone.trim() || null,
        email: email.trim() || null,
        atualizadoEm: agora,
        sincronizado: 0,
      };

      const proximosExcluidos = new Set(idsExcluidos);
      proximosExcluidos.delete(idGerado);
      setIdsExcluidos(proximosExcluidos);

      const proximosCriados = new Set(idsRecemCriados);
      proximosCriados.add(idGerado);
      setIdsRecemCriados(proximosCriados);

      await salvarPessoa(novaPessoaLocal, 0);

      setPacientes((prev) => {
        const semDuplicado = prev.filter((item) => item.id !== novaPessoaLocal.id);
        return [...semDuplicado, novaPessoaLocal].sort((a, b) =>
          a.nome.localeCompare(b.nome)
        );
      });

      if (!modoOffline && token) {
        try {
          const payload = montarPessoaRequest(novaPessoaLocal);
          const criada = await criarPessoa(token, payload);
          const idFinal = criada?.id || payload.id;

          const pessoaSincronizada: PessoaLocal = {
            ...novaPessoaLocal,
            id: idFinal,
            dataNascimento: payload.dataNascimento,
            sexo: payload.sexo,
            sincronizado: 1,
          };

          await salvarPessoa(pessoaSincronizada, 1);

          setPacientes((prev) => {
            const semAntigo = prev.filter(
              (item) =>
                item.id !== novaPessoaLocal.id && item.id !== pessoaSincronizada.id
            );
            return [...semAntigo, pessoaSincronizada].sort((a, b) =>
              a.nome.localeCompare(b.nome)
            );
          });
        } catch {
          setStatusSync(
            "Paciente salvo localmente; será sincronizado quando possível."
          );
        }
      } else {
        setStatusSync(
          "Paciente salvo offline; será sincronizado após ficar online."
        );
      }

      setNome("");
      setCpf("");
      setDataNascimento("");
      setSexo("M");
      setTelefone("");
      setEmail("");
      setModalNovo(false);
    } catch (erro) {
      Alert.alert(
        "Erro",
        erro instanceof Error ? erro.message : "Não foi possível cadastrar paciente."
      );
    } finally {
      setSalvando(false);
    }
  }

  async function handleExcluirPaciente(paciente: PessoaLocal) {
    try {
      setExcluindoId(paciente.id);

      const proximosExcluidos = new Set(idsExcluidos);
      proximosExcluidos.add(paciente.id);
      setIdsExcluidos(proximosExcluidos);

      const proximosCriados = new Set(idsRecemCriados);
      proximosCriados.delete(paciente.id);
      setIdsRecemCriados(proximosCriados);

      setPacientes((prev) => prev.filter((item) => item.id !== paciente.id));

      if (pacienteSelecionado?.id === paciente.id) {
        setPacienteSelecionado(null);
      }

      await excluirPessoaLocal(paciente.id);

      if (!modoOffline && token && paciente.sincronizado === 1) {
        try {
          await excluirPessoa(token, paciente.id);
        } catch (erroApi) {
          console.warn(
            "Falha ao excluir pessoa na API; removida localmente:",
            erroApi
          );
        }
      }

      setStatusSync(`Paciente "${paciente.nome}" excluído.`);
    } catch (erro) {
      Alert.alert(
        "Erro ao excluir",
        erro instanceof Error
          ? erro.message
          : "Não foi possível excluir o paciente."
      );
    } finally {
      setExcluindoId(null);
    }
  }

  if (pacienteSelecionado) {
    return (
      <PacienteDetalhesScreen
        profissional={profissional}
        token={token}
        paciente={pacienteSelecionado}
        modoOffline={modoOffline}
        aoVoltar={() => {
          setPacienteSelecionado(null);
          carregarPacientes(idsExcluidos, idsRecemCriados, false);
        }}
      />
    );
  }

  const filtrados = pacientes.filter((p) => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return true;
    return (
      p.nome.toLowerCase().includes(termo) ||
      (p.cpf && p.cpf.toLowerCase().includes(termo))
    );
  });

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>MedicalField</Text>
          <Text style={styles.subtitulo}>
            {profissional.nome} ({profissional.perfil})
          </Text>
        </View>

        <View style={styles.acoesTopo}>
          <TouchableOpacity
            style={[
              styles.botaoModo,
              modoOffline ? styles.botaoModoOffline : styles.botaoModoOnline,
            ]}
            onPress={alternarModoOffline}
          >
            <Text
              style={[
                styles.textoModo,
                modoOffline ? styles.textoModoOffline : styles.textoModoOnline,
              ]}
            >
              {modoOffline ? "MODO OFFLINE" : "MODO ONLINE"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.botaoSync,
              (sincronizando || modoOffline) && styles.botaoDesabilitado,
            ]}
            onPress={() => handleSincronizar(false)}
            disabled={sincronizando || modoOffline}
          >
            <Text style={styles.textoSync}>
              {sincronizando ? "Sincronizando..." : "Sincronizar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={aoSair}>
            <Text style={styles.sair}>Sair</Text>
          </TouchableOpacity>
        </View>
      </View>

      {statusSync && (
        <View style={styles.bannerSync}>
          <Text style={styles.textoBannerSync}>{statusSync}</Text>
        </View>
      )}

      <View style={styles.barraAcoes}>
        <TextInput
          style={styles.campoBusca}
          placeholder="Buscar paciente por nome ou CPF..."
          placeholderTextColor="#999"
          value={busca}
          onChangeText={setBusca}
        />

        <TouchableOpacity
          style={styles.botaoNovo}
          onPress={() => setModalNovo(true)}
        >
          <Text style={styles.textoBotaoNovo}>+ Novo paciente</Text>
        </TouchableOpacity>
      </View>

      {carregando ? (
        <View style={styles.carregando}>
          <ActivityIndicator size="large" color="#E27B1D" />
          <Text style={styles.textoCarregando}>Carregando pacientes...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.lista}
          contentContainerStyle={styles.listaConteudo}
          showsVerticalScrollIndicator={false}
        >
          {filtrados.length === 0 ? (
            <View style={styles.cardVazio}>
              <Text style={styles.textoVazio}>
                Nenhum paciente encontrado.
              </Text>
            </View>
          ) : (
            filtrados.map((paciente) => (
              <View key={paciente.id} style={styles.cardPaciente}>
                <TouchableOpacity
                  style={styles.areaPrincipalCard}
                  onPress={() => setPacienteSelecionado(paciente)}
                >
                  <View style={styles.linhaTopoCard}>
                    <Text style={styles.nomePaciente}>{paciente.nome}</Text>
                    <Text
                      style={[
                        styles.statusBadge,
                        paciente.sincronizado === 1
                          ? styles.badgeSincronizado
                          : styles.badgePendente,
                      ]}
                    >
                      {paciente.sincronizado === 1
                        ? "Sincronizado"
                        : "Pendente"}
                    </Text>
                  </View>

                  <Text style={styles.detalhePaciente}>
                    CPF: {paciente.cpf || "Não informado"}
                  </Text>
                  {paciente.telefone ? (
                    <Text style={styles.detalhePaciente}>
                      Telefone: {paciente.telefone}
                    </Text>
                  ) : null}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.botaoExcluir,
                    excluindoId === paciente.id && styles.botaoDesabilitado,
                  ]}
                  onPress={() => handleExcluirPaciente(paciente)}
                  disabled={excluindoId === paciente.id}
                >
                  <Text style={styles.textoExcluir}>
                    {excluindoId === paciente.id ? "Excluindo..." : "Excluir"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={modalNovo}
        transparent
        animationType="slide"
        onRequestClose={() => setModalNovo(false)}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modal}>
            <Text style={styles.tituloModal}>Novo paciente</Text>

            <Text style={styles.labelModal}>Nome completo *</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: Maria da Silva"
              placeholderTextColor="#999"
              value={nome}
              onChangeText={setNome}
            />

            <Text style={styles.labelModal}>CPF</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: 123.456.789-00"
              placeholderTextColor="#999"
              keyboardType="numeric"
              value={cpf}
              onChangeText={setCpf}
            />

            <Text style={styles.labelModal}>Data de nascimento</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="AAAA-MM-DD ou DD/MM/AAAA"
              placeholderTextColor="#999"
              value={dataNascimento}
              onChangeText={setDataNascimento}
            />

            <Text style={styles.labelModal}>Sexo</Text>
            <View style={styles.linhaSexo}>
              {(["M", "F", "O"] as const).map((opcao) => (
                <TouchableOpacity
                  key={opcao}
                  style={[
                    styles.botaoSexo,
                    sexo === opcao && styles.botaoSexoAtivo,
                  ]}
                  onPress={() => setSexo(opcao)}
                >
                  <Text
                    style={[
                      styles.textoSexo,
                      sexo === opcao && styles.textoSexoAtivo,
                    ]}
                  >
                    {opcao === "M"
                      ? "Masculino"
                      : opcao === "F"
                      ? "Feminino"
                      : "Outro"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.labelModal}>Telefone</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: (11) 99999-9999"
              placeholderTextColor="#999"
              keyboardType="phone-pad"
              value={telefone}
              onChangeText={setTelefone}
            />

            <Text style={styles.labelModal}>E-mail</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: maria@email.com"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <TouchableOpacity
              style={[
                styles.botaoSalvarModal,
                salvando && styles.botaoDesabilitado,
              ]}
              onPress={handleSalvarNovoPaciente}
              disabled={salvando}
            >
              <Text style={styles.textoBotaoSalvarModal}>
                {salvando ? "Salvando..." : "Salvar paciente"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelarModal}
              onPress={() => setModalNovo(false)}
              disabled={salvando}
            >
              <Text style={styles.textoCancelarModal}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA", padding: 24 },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    flexWrap: "wrap",
    gap: 12,
  },
  titulo: { fontSize: 26, fontWeight: "bold", color: "#E27B1D" },
  subtitulo: { fontSize: 13, color: "#666", marginTop: 2 },
  acoesTopo: { flexDirection: "row", alignItems: "center", gap: 10 },
  botaoModo: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  botaoModoOnline: { backgroundColor: "#EAF7EE", borderColor: "#1E8449" },
  botaoModoOffline: { backgroundColor: "#FFF3E6", borderColor: "#E27B1D" },
  textoModo: { fontSize: 12, fontWeight: "800" },
  textoModoOnline: { color: "#1E8449" },
  textoModoOffline: { color: "#B45309" },
  botaoSync: {
    backgroundColor: "#E27B1D",
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  textoSync: { color: "#FFF", fontWeight: "bold", fontSize: 13 },
  botaoDesabilitado: { opacity: 0.6 },
  sair: { color: "#C0392B", fontWeight: "bold", fontSize: 14 },
  bannerSync: {
    backgroundColor: "#FFF3E6",
    borderLeftWidth: 4,
    borderLeftColor: "#E27B1D",
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
  },
  textoBannerSync: { color: "#7A3E00", fontSize: 13, fontWeight: "600" },
  barraAcoes: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  campoBusca: {
    flex: 1,
    minWidth: 220,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: "#222",
  },
  botaoNovo: {
    backgroundColor: "#1E8449",
    paddingHorizontal: 18,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
  },
  textoBotaoNovo: { color: "#FFF", fontWeight: "bold", fontSize: 14 },
  carregando: { flex: 1, justifyContent: "center", alignItems: "center" },
  textoCarregando: { marginTop: 10, color: "#666" },
  lista: { flex: 1 },
  listaConteudo: { paddingBottom: 32 },
  cardVazio: {
    backgroundColor: "#FFF",
    padding: 24,
    borderRadius: 10,
    alignItems: "center",
  },
  textoVazio: { color: "#666", fontSize: 14 },
  cardPaciente: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#E27B1D",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  areaPrincipalCard: { flex: 1 },
  linhaTopoCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    gap: 8,
  },
  nomePaciente: { fontSize: 17, fontWeight: "bold", color: "#222" },
  detalhePaciente: { fontSize: 13, color: "#555", marginTop: 2 },
  statusBadge: {
    fontSize: 11,
    fontWeight: "bold",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    overflow: "hidden",
  },
  badgeSincronizado: { backgroundColor: "#E8F8F0", color: "#1E8449" },
  badgePendente: { backgroundColor: "#FEF5E7", color: "#D68910" },
  botaoExcluir: {
    backgroundColor: "#FDEDEC",
    borderWidth: 1,
    borderColor: "#E6B0AA",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  textoExcluir: { color: "#C0392B", fontWeight: "700", fontSize: 12 },
  fundoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 24,
  },
  tituloModal: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 10,
  },
  labelModal: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    marginTop: 10,
    marginBottom: 5,
  },
  inputModal: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: "#222",
  },
  linhaSexo: { flexDirection: "row", gap: 8 },
  botaoSexo: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
    alignItems: "center",
    backgroundColor: "#F8F8F8",
  },
  botaoSexoAtivo: { backgroundColor: "#FFF3E6", borderColor: "#E27B1D" },
  textoSexo: { fontSize: 13, fontWeight: "600", color: "#555" },
  textoSexoAtivo: { color: "#E27B1D", fontWeight: "700" },
  botaoSalvarModal: {
    backgroundColor: "#1E8449",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  textoBotaoSalvarModal: { color: "#FFF", fontWeight: "bold", fontSize: 15 },
  botaoCancelarModal: { padding: 12, alignItems: "center", marginTop: 6 },
  textoCancelarModal: { color: "#777", fontWeight: "600" },
});
