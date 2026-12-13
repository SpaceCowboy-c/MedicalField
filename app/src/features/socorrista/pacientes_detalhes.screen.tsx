
import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";

import * as Crypto from "expo-crypto";

import { Profissional } from "../../services/auth_service";
import {
  buscarProntuarios,
  criarProntuario,
  atualizarProntuario,
  buscarAtendimentos,
  buscarMedicamentos,
  baixarFichaPdf,
  enviarFichaPorEmail,
  enviarEmailOfflineWeb,
  Prontuario,
  Atendimento,
  Medicamento,
} from "../../services/medicalfield_service";

import {
  PessoaLocal,
  ProntuarioLocal,
  buscarProntuarioPorPessoa,
  salvarProntuario,
  buscarAtendimentosLocais,
  salvarMedicamentoLocal,
  buscarMedicamentosLocais,
} from "../../database";

import AtendimentoScreen from "./socorrista_screen";

type Props = {
  profissional: Profissional;
  token: string;
  paciente: PessoaLocal;
  modoOffline?: boolean;
  aoVoltar: () => void;
};

type ItemUsoContinuo = {
  nome: string;
  dose?: string;
  frequencia?: string;
};

type AtendimentoExibicao = Atendimento & {
  medicamentosAdministrados?: unknown;
};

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

function parseUsoContinuo(raw?: string | null): ItemUsoContinuo[] {
  if (!raw?.trim()) return [];

  try {
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => ({
          nome: String(item?.nome ?? "").trim(),
          dose: item?.dose ? String(item.dose).trim() : "",
          frequencia: item?.frequencia
            ? String(item.frequencia).trim()
            : "",
        }))
        .filter((item) => item.nome.length > 0);
    }
  } catch {
    return raw
      .split(/[;\n]+/)
      .map((parte) => parte.trim())
      .filter(Boolean)
      .map((nome) => ({ nome, dose: "", frequencia: "" }));
  }

  return [];
}

function formatarDataHora(iso?: string | null): string {
  if (!iso) return "-";

  const d = new Date(iso);

  if (Number.isNaN(d.getTime())) return iso;

  return d.toLocaleString("pt-BR");
}

function formatarMedicamentosAdministrados(
  at: AtendimentoExibicao,
  mapaNomes: Map<number, string>
): string {
  const raw = at.medicamentosAdministrados ?? at.medicamentos;

  if (!raw) return "Nenhum informado";

  let lista: Array<Record<string, unknown>> = [];

  if (Array.isArray(raw)) {
    lista = raw as Array<Record<string, unknown>>;
  } else if (typeof raw === "string") {
    const texto = raw.trim();

    if (!texto) return "Nenhum informado";

    if (texto.startsWith("[")) {
      try {
        const parsed = JSON.parse(texto);

        if (Array.isArray(parsed)) {
          lista = parsed;
        } else {
          return texto;
        }
      } catch {
        return texto;
      }
    } else {
      return texto;
    }
  } else {
    return String(raw);
  }

  if (lista.length === 0) return "Nenhum informado";

  return lista
    .map((m) => {
      const medIdNum = Number(m?.medicamento_id ?? m?.medicamentoId);

      const nomeMed =
        (!Number.isNaN(medIdNum) && mapaNomes.get(medIdNum)) ||
        (typeof m?.nome === "string" && m.nome) ||
        (!Number.isNaN(medIdNum)
          ? `Medicamento #${medIdNum}`
          : "Medicamento");

      const dose = m?.dose
        ? `${m.dose} ${m?.unidade ?? ""}`.trim()
        : "";

      const via = m?.via ? `via ${m.via}` : "";

      return [nomeMed, dose, via].filter(Boolean).join(" • ");
    })
    .join(" | ");
}

export default function PacienteDetalhesScreen({
  profissional,
  token,
  paciente,
  modoOffline = false,
  aoVoltar,
}: Props) {
  const [carregando, setCarregando] = useState(true);
  const [telaAtendimento, setTelaAtendimento] = useState(false);
  const [salvandoTudo, setSalvandoTudo] = useState(false);

  const [prontuario, setProntuario] = useState<Prontuario | null>(null);
  const [prontuarioLocal, setProntuarioLocal] =
    useState<ProntuarioLocal | null>(null);

  const [atendimentos, setAtendimentos] = useState<AtendimentoExibicao[]>([]);
  const [itensUsoContinuo, setItensUsoContinuo] = useState<ItemUsoContinuo[]>(
    []
  );

  const [catalogoMedicamentos, setCatalogoMedicamentos] = useState<
    Medicamento[]
  >([]);

  const [modalMedicamento, setModalMedicamento] = useState(false);
  const [nomeMed, setNomeMed] = useState("");
  const [principioAtivo, setPrincipioAtivo] = useState("");
  const [apresentacao, setApresentacao] = useState("");
  const [doseMed, setDoseMed] = useState("");
  const [frequenciaMed, setFrequenciaMed] = useState("");
  const [salvandoMed, setSalvandoMed] = useState(false);

  const [acaoDocumentoId, setAcaoDocumentoId] = useState<string | null>(null);
  const [modalEmailAtendimentoId, setModalEmailAtendimentoId] = useState<
    string | null
  >(null);

  const [emailDestino, setEmailDestino] = useState(paciente.email || "");
  const [enviandoEmail, setEnviandoEmail] = useState(false);

  async function carregarMedicamentosDisponiveis() {
    try {
      const locais = await buscarMedicamentosLocais();

      let combinados: Medicamento[] = locais.map((m) => ({
        id: m.id,
        nome: m.nome,
        principioAtivo: m.principioAtivo ?? null,
        apresentacao: m.apresentacao ?? m.miligramagem ?? null,
        doseMaximaDiaMg: null,
        contraindicacoes: null,
      }));

      if (!modoOffline && token) {
        try {
          const remotos = await buscarMedicamentos(token);

          if (Array.isArray(remotos)) {
            const mapa = new Map<number, Medicamento>();

            for (const r of remotos) {
              mapa.set(r.id, r);

              await salvarMedicamentoLocal(
                {
                  id: r.id,
                  nome: r.nome,
                  principioAtivo: r.principioAtivo ?? null,
                  apresentacao: r.apresentacao ?? null,
                  miligramagem: r.apresentacao ?? null,
                  sincronizado: 1,
                },
                1
              ).catch(() => {});
            }

            for (const c of combinados) {
              if (!mapa.has(c.id)) mapa.set(c.id, c);
            }

            combinados = Array.from(mapa.values());
          }
        } catch {}
      }

      combinados.sort((a, b) => a.nome.localeCompare(b.nome));
      setCatalogoMedicamentos(combinados);
    } catch {}
  }

  async function carregarDados() {
    try {
      setCarregando(true);

      const localPr = await buscarProntuarioPorPessoa(paciente.id);
      setProntuarioLocal(localPr);

      let prontuarioAtual: Prontuario | null = null;

      if (localPr) {
        prontuarioAtual = {
          id: localPr.id,
          pessoaId: localPr.pessoaId,
          tipoSanguineo: localPr.tipoSanguineo ?? null,
          alergias: localPr.alergias ?? null,
          condicoesCronicas: localPr.condicoesCronicas ?? null,
          usoContinuo: localPr.usoContinuo ?? null,
          observacoes: localPr.observacoes ?? null,
          atualizadoEm: localPr.atualizadoEm ?? null,
        };
      }

      const idsProntuario = new Set<string>();

      if (localPr?.id) {
        idsProntuario.add(localPr.id);
      }

      const todosLocais = await buscarAtendimentosLocais();
      const mapa = new Map<string, AtendimentoExibicao>();

      for (const item of todosLocais) {
        const d = (item.dados || {}) as Record<string, any>;

        const pertenceAoPaciente =
          idsProntuario.has(item.prontuarioId) ||
          d.pessoaId === paciente.id;

        if (!pertenceAoPaciente) continue;

        if (item.prontuarioId) {
          idsProntuario.add(item.prontuarioId);
        }

        if (d.prontuarioId) {
          idsProntuario.add(String(d.prontuarioId));
        }

        mapa.set(item.id, {
          id: item.id,
          prontuarioId: item.prontuarioId,
          dataHora: d.dataHora ?? d.atualizadoEm ?? new Date().toISOString(),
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
          triagemProtocolo: d.triagemProtocolo ?? null,
          triagemClassificacao: d.triagemClassificacao ?? null,
          medicamentos: Array.isArray(d.medicamentos)
            ? d.medicamentos
            : undefined,
          medicamentosAdministrados:
            d.medicamentosAdministrados ?? d.medicamentos ?? null,
          procedimentos: d.procedimentos ?? null,
          destino: d.destino ?? null,
          atualizadoEm: d.atualizadoEm ?? null,
        });
      }

      if (!modoOffline && token) {
        try {
          const todosPr = await buscarProntuarios(token);

          const prApi =
            todosPr.find((p) => p.pessoaId === paciente.id) ?? null;

          if (prApi) {
            prontuarioAtual = prApi;
            idsProntuario.add(prApi.id);

            await salvarProntuario(
              {
                id: prApi.id,
                pessoaId: prApi.pessoaId,
                tipoSanguineo: prApi.tipoSanguineo ?? null,
                alergias: prApi.alergias ?? null,
                condicoesCronicas: prApi.condicoesCronicas ?? null,
                usoContinuo: prApi.usoContinuo ?? null,
                observacoes: prApi.observacoes ?? null,
                atualizadoEm: prApi.atualizadoEm ?? new Date().toISOString(),
              },
              1
            );
          }
        } catch (erroPrApi) {
          console.warn(
            "Falha ao buscar prontuário na API. Usando local:",
            erroPrApi
          );
        }

        try {
          const todosAtApi = await buscarAtendimentos(token);

          for (const a of todosAtApi) {
            const extra = a as AtendimentoExibicao & { pessoaId?: string };

            const bateProntuario = idsProntuario.has(a.prontuarioId);
            const batePessoa = extra.pessoaId === paciente.id;

            if (!bateProntuario && !batePessoa) continue;

            const local = mapa.get(a.id);

            const medsApi =
              Array.isArray(a.medicamentos) && a.medicamentos.length > 0
                ? a.medicamentos
                : undefined;

            mapa.set(a.id, {
              ...local,
              ...a,
              medicamentos: medsApi ?? local?.medicamentos,
              medicamentosAdministrados:
                extra.medicamentosAdministrados ??
                medsApi ??
                local?.medicamentosAdministrados ??
                null,
            });
          }
        } catch (erroAtApi) {
          console.warn(
            "Falha ao buscar atendimentos na API. Usando local:",
            erroAtApi
          );
        }
      }

      // Organiza os atendimentos do mais recente para o mais antigo.
      const listaAtendimentos = Array.from(mapa.values());

      listaAtendimentos.sort((a, b) => {
        const ta = new Date(a.dataHora || 0).getTime();
        const tb = new Date(b.dataHora || 0).getTime();

        return tb - ta;
      });

      setProntuario(prontuarioAtual);
      setItensUsoContinuo(parseUsoContinuo(prontuarioAtual?.usoContinuo));
      setAtendimentos(listaAtendimentos);

      await carregarMedicamentosDisponiveis();
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, [paciente.id, token, modoOffline]);

  function selecionarMedicamentoDoBanco(med: Medicamento) {
    setNomeMed(med.nome);
    setPrincipioAtivo(med.principioAtivo || "");
    setApresentacao(med.apresentacao || "");
  }

  async function handleSalvarMedicamentoUsoContinuo() {
    if (!nomeMed.trim()) {
      Alert.alert("Atenção", "Informe o nome do medicamento.");
      return;
    }

    try {
      setSalvandoMed(true);

      const idGerado = -Math.floor(Date.now() % 1000000000);
      const nomeLimpo = nomeMed.trim();
      const principioLimpo = principioAtivo.trim() || null;
      const apresLimpa = apresentacao.trim() || null;

      await salvarMedicamentoLocal(
        {
          id: idGerado,
          nome: nomeLimpo,
          miligramagem: apresLimpa,
          principioAtivo: principioLimpo,
          apresentacao: apresLimpa,
          sincronizado: 0,
        },
        0
      );

      const atualizados: ItemUsoContinuo[] = [
        ...itensUsoContinuo,
        {
          nome: nomeLimpo,
          dose: doseMed.trim() || apresLimpa || "",
          frequencia: frequenciaMed.trim() || "",
        },
      ];

      const agora = new Date().toISOString();
      const jsonUsoContinuo = JSON.stringify(atualizados);

      const baseProntuario: ProntuarioLocal = prontuarioLocal ?? {
        id: prontuario?.id || gerarIdSeguro(),
        pessoaId: paciente.id,
        tipoSanguineo: prontuario?.tipoSanguineo ?? null,
        alergias: prontuario?.alergias ?? null,
        condicoesCronicas: prontuario?.condicoesCronicas ?? null,
        usoContinuo: jsonUsoContinuo,
        observacoes: prontuario?.observacoes ?? null,
        atualizadoEm: agora,
        sincronizado: 0,
      };

      const prontuarioAtualizado: ProntuarioLocal = {
        ...baseProntuario,
        usoContinuo: jsonUsoContinuo,
        atualizadoEm: agora,
        sincronizado: 0,
      };

      await salvarProntuario(prontuarioAtualizado, 0);

      if (!modoOffline && token) {
        try {
          const payloadPr = {
            id: prontuarioAtualizado.id,
            pessoaId: prontuarioAtualizado.pessoaId,
            tipoSanguineo: prontuarioAtualizado.tipoSanguineo ?? null,
            alergias: prontuarioAtualizado.alergias ?? null,
            condicoesCronicas: prontuarioAtualizado.condicoesCronicas ?? null,
            usoContinuo: prontuarioAtualizado.usoContinuo ?? null,
            observacoes: prontuarioAtualizado.observacoes ?? null,
            atualizadoEm: agora,
          };

          if (prontuario?.id) {
            try {
              await atualizarProntuario(
                token,
                prontuarioAtualizado.id,
                payloadPr
              );
            } catch {
              await criarProntuario(token, payloadPr);
            }
          } else {
            await criarProntuario(token, payloadPr);
          }

          await salvarProntuario(prontuarioAtualizado, 1);
          prontuarioAtualizado.sincronizado = 1;
        } catch {}
      }

      setItensUsoContinuo(atualizados);
      setProntuarioLocal(prontuarioAtualizado);

      setProntuario({
        id: prontuarioAtualizado.id,
        pessoaId: prontuarioAtualizado.pessoaId,
        tipoSanguineo: prontuarioAtualizado.tipoSanguineo ?? null,
        alergias: prontuarioAtualizado.alergias ?? null,
        condicoesCronicas: prontuarioAtualizado.condicoesCronicas ?? null,
        usoContinuo: prontuarioAtualizado.usoContinuo ?? null,
        observacoes: prontuarioAtualizado.observacoes ?? null,
        atualizadoEm: prontuarioAtualizado.atualizadoEm ?? null,
      });

      setNomeMed("");
      setPrincipioAtivo("");
      setApresentacao("");
      setDoseMed("");
      setFrequenciaMed("");
      setModalMedicamento(false);

      // Atualiza o catálogo depois de salvar o medicamento.
      await carregarMedicamentosDisponiveis();
    } catch (erro) {
      Alert.alert(
        "Erro ao salvar",
        erro instanceof Error
          ? erro.message
          : "Não foi possível salvar o medicamento."
      );
    } finally {
      setSalvandoMed(false);
    }
  }

  async function handleSalvarTudoEVoltar() {
    try {
      setSalvandoTudo(true);

      const agora = new Date().toISOString();

      const usoContinuoSerializado =
        itensUsoContinuo.length > 0
          ? JSON.stringify(itensUsoContinuo)
          : prontuarioLocal?.usoContinuo ?? prontuario?.usoContinuo ?? null;

      const prontuarioParaSalvar: ProntuarioLocal = {
        id: prontuarioLocal?.id || prontuario?.id || gerarIdSeguro(),
        pessoaId: paciente.id,
        tipoSanguineo:
          prontuarioLocal?.tipoSanguineo ?? prontuario?.tipoSanguineo ?? null,
        alergias: prontuarioLocal?.alergias ?? prontuario?.alergias ?? null,
        condicoesCronicas:
          prontuarioLocal?.condicoesCronicas ??
          prontuario?.condicoesCronicas ??
          null,
        usoContinuo: usoContinuoSerializado,
        observacoes:
          prontuarioLocal?.observacoes ?? prontuario?.observacoes ?? null,
        atualizadoEm: agora,
        sincronizado: 0,
      };

      await salvarProntuario(prontuarioParaSalvar, 0);

      setProntuarioLocal(prontuarioParaSalvar);

      setProntuario({
        id: prontuarioParaSalvar.id,
        pessoaId: prontuarioParaSalvar.pessoaId,
        tipoSanguineo: prontuarioParaSalvar.tipoSanguineo ?? null,
        alergias: prontuarioParaSalvar.alergias ?? null,
        condicoesCronicas: prontuarioParaSalvar.condicoesCronicas ?? null,
        usoContinuo: prontuarioParaSalvar.usoContinuo ?? null,
        observacoes: prontuarioParaSalvar.observacoes ?? null,
        atualizadoEm: prontuarioParaSalvar.atualizadoEm ?? agora,
      });

      let sincronizadoAgora = false;

      if (!modoOffline && token) {
        try {
          const payloadPr: Prontuario = {
            id: prontuarioParaSalvar.id,
            pessoaId: prontuarioParaSalvar.pessoaId,
            tipoSanguineo: prontuarioParaSalvar.tipoSanguineo ?? null,
            alergias: prontuarioParaSalvar.alergias ?? null,
            condicoesCronicas: prontuarioParaSalvar.condicoesCronicas ?? null,
            usoContinuo: prontuarioParaSalvar.usoContinuo ?? null,
            observacoes: prontuarioParaSalvar.observacoes ?? null,
            atualizadoEm: prontuarioParaSalvar.atualizadoEm ?? agora,
          };

          const existentes = await buscarProntuarios(token);

          const existe = existentes.some(
            (p) => p.id === prontuarioParaSalvar.id
          );

          if (existe) {
            await atualizarProntuario(
              token,
              prontuarioParaSalvar.id,
              payloadPr
            );
          } else {
            await criarProntuario(token, payloadPr);
          }

          await salvarProntuario(prontuarioParaSalvar, 1);

          sincronizadoAgora = true;

          setProntuarioLocal({
            ...prontuarioParaSalvar,
            sincronizado: 1,
          });
        } catch (erro) {
          console.warn("Prontuário mantido localmente:", erro);
        }
      }

      Alert.alert(
        "Sucesso",
        sincronizadoAgora
          ? "Prontuário salvo e sincronizado."
          : modoOffline
          ? "Prontuário salvo localmente. Será sincronizado quando a conexão voltar."
          : "Prontuário salvo localmente."
      );

      aoVoltar();
    } catch (erro) {
      Alert.alert(
        "Erro ao salvar",
        erro instanceof Error
          ? erro.message
          : "Não foi possível salvar o prontuário localmente."
      );
    } finally {
      setSalvandoTudo(false);
    }
  }

  async function handleBaixarPdf(at: AtendimentoExibicao) {
    try {
      setAcaoDocumentoId(at.id);

      if (modoOffline) {
        Alert.alert(
          "Aviso",
          "A visualização da ficha offline ainda utiliza a geração local."
        );
        return;
      }

      const arquivo = await baixarFichaPdf(token, at.id);

      if (!(arquivo instanceof Blob)) {
        throw new Error("A API não retornou um arquivo PDF válido.");
      }

      if (arquivo.size === 0) {
        throw new Error("O arquivo PDF está vazio.");
      }

      const url = URL.createObjectURL(
        new Blob([arquivo], { type: "application/pdf" })
      );

      const novaAba = window.open(url, "_blank");

      if (!novaAba) {
        URL.revokeObjectURL(url);

        throw new Error(
          "O navegador bloqueou a abertura do PDF. Permita pop-ups para este site."
        );
      }

      novaAba.addEventListener("beforeunload", () => {
        URL.revokeObjectURL(url);
      });
    } catch (erro) {
      Alert.alert(
        "Erro ao abrir PDF",
        erro instanceof Error
          ? erro.message
          : "Não foi possível abrir a ficha."
      );
    } finally {
      setAcaoDocumentoId(null);
    }
  }

  function abrirModalEmail(atendimentoId: string) {
    setEmailDestino(paciente.email || "");
    setModalEmailAtendimentoId(atendimentoId);
  }

  async function handleConfirmarEnvioEmail() {
    if (!modalEmailAtendimentoId) return;

    const atAlvo = atendimentos.find(
      (a) => a.id === modalEmailAtendimentoId
    );

    const enviarLocal = () => {
      enviarEmailOfflineWeb(emailDestino || paciente.email || "", {
        pacienteNome: paciente.nome,
        dataHora: formatarDataHora(atAlvo?.dataHora),
        queixaPrincipal: atAlvo?.queixaPrincipal,
        triagemClassificacao: atAlvo?.triagemClassificacao,
        procedimentos: atAlvo?.procedimentos,
        destino: atAlvo?.destino,
      });
    };

    if (modoOffline) {
      enviarLocal();
      setModalEmailAtendimentoId(null);
      return;
    }

    try {
      setEnviandoEmail(true);

      const res = await enviarFichaPorEmail(
        token,
        modalEmailAtendimentoId,
        emailDestino
      );

      setModalEmailAtendimentoId(null);

      Alert.alert(
        "Solicitação enviada",
        `Enviado para ${res.destinatario} (enviado=${String(
          res.enviado
        )}). Se não aparecer na caixa de entrada, verifique a pasta SPAM.`
      );
    } catch {
      enviarLocal();
      setModalEmailAtendimentoId(null);
    } finally {
      setEnviandoEmail(false);
    }
  }

  if (telaAtendimento) {
    return (
      <AtendimentoScreen
        profissional={profissional}
        token={token}
        paciente={paciente}
        modoOffline={modoOffline}
        aoVoltar={() => {
          setTelaAtendimento(false);
          carregarDados();
        }}
      />
    );
  }

  if (carregando) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator size="large" color="#E27B1D" />
        <Text style={styles.textoCarregando}>
          Carregando detalhes do paciente...
        </Text>
      </View>
    );
  }

  const prontuarioEnviado = prontuarioLocal?.sincronizado === 1;

  const mapaNomesMedicamentos = new Map<number, string>();

  for (const m of catalogoMedicamentos) {
    mapaNomesMedicamentos.set(m.id, m.nome);
  }

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>MedicalField</Text>
          <Text style={styles.subtitulo}>Detalhes do paciente</Text>
        </View>

        <View style={styles.topoDireita}>
          <View
            style={[
              styles.badgeRede,
              modoOffline ? styles.badgeOffline : styles.badgeOnline,
            ]}
          >
            <Text
              style={[
                styles.textoBadgeRede,
                modoOffline
                  ? styles.textoBadgeOffline
                  : styles.textoBadgeOnline,
              ]}
            >
              {modoOffline ? "OFFLINE" : "ONLINE"}
            </Text>
          </View>

          <TouchableOpacity onPress={aoVoltar}>
            <Text style={styles.voltar}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.conteudo}
        contentContainerStyle={styles.conteudoInterno}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardPaciente}>
          <Text style={styles.nomePaciente}>{paciente.nome}</Text>

          <Text style={styles.infoPaciente}>
            CPF: {paciente.cpf || "Não informado"}
          </Text>

          <Text style={styles.infoPaciente}>
            Nascimento: {paciente.dataNascimento || "Não informado"}
          </Text>

          <Text style={styles.infoPaciente}>
            Sexo: {paciente.sexo || "Não informado"}
          </Text>

          <Text style={styles.infoPaciente}>
            Telefone: {paciente.telefone || "Não informado"}
          </Text>

          <Text style={styles.infoPaciente}>
            E-mail: {paciente.email || "Não informado"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.botaoNovoAtendimento}
          onPress={() => setTelaAtendimento(true)}
        >
          <Text style={styles.textoBotaoPrincipal}>
            + Novo atendimento de emergência
          </Text>
        </TouchableOpacity>

        <Text style={styles.tituloSecao}>
          Medicamentos de uso contínuo
        </Text>

        <View style={styles.cardSecao}>
          {itensUsoContinuo.length === 0 ? (
            <Text style={styles.valorCampo}>
              Nenhum medicamento de uso contínuo cadastrado.
            </Text>
          ) : (
            itensUsoContinuo.map((item, idx) => (
              <Text key={`${item.nome}-${idx}`} style={styles.itemListaMed}>
                - {item.nome}
                {item.dose ? ` (${item.dose})` : ""}
                {item.frequencia ? ` — ${item.frequencia}` : ""}
              </Text>
            ))
          )}

          <TouchableOpacity
            style={styles.botaoAdicionarMed}
            onPress={() => {
              carregarMedicamentosDisponiveis();
              setModalMedicamento(true);
            }}
          >
            <Text style={styles.textoBotaoAdicionarMed}>
              + Adicionar medicamento ao prontuário
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.tituloSecao}>
          Histórico de atendimentos
        </Text>

        {atendimentos.length === 0 ? (
          <View style={styles.cardSecao}>
            <Text style={styles.valorCampo}>
              Nenhum atendimento registrado para este paciente.
            </Text>
          </View>
        ) : (
          atendimentos.map((at, index) => {
            const pa =
              at.pressaoSistolica || at.pressaoDiastolica
                ? `${at.pressaoSistolica ?? "-"}/${at.pressaoDiastolica ?? "-"}`
                : "Não informado";

            const glasgow =
              at.glasgowOcular || at.glasgowVerbal || at.glasgowMotora
                ? `${
                    (at.glasgowOcular ?? 0) +
                    (at.glasgowVerbal ?? 0) +
                    (at.glasgowMotora ?? 0)
                  } (O${at.glasgowOcular ?? "-"} V${at.glasgowVerbal ?? "-"} M${
                    at.glasgowMotora ?? "-"
                  })`
                : "Não informado";

            return (
              <View key={at.id} style={styles.cardAtendimento}>
                <Text style={styles.tituloAtendimento}>
                  Atendimento {atendimentos.length - index}
                </Text>

                <Text style={styles.dataAtendimento}>
                  {formatarDataHora(at.dataHora)}
                </Text>

                <View style={styles.acoesFicha}>
                  <TouchableOpacity
                    style={[
                      styles.botaoPdf,
                      acaoDocumentoId === at.id && styles.botaoDesabilitado,
                    ]}
                    onPress={() => handleBaixarPdf(at)}
                    disabled={acaoDocumentoId === at.id}
                  >
                    <Text style={styles.textoBotaoPdf}>
                      {acaoDocumentoId === at.id
                        ? "Gerando..."
                        : "Baixar PDF"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.botaoEmail}
                    onPress={() => abrirModalEmail(at.id)}
                  >
                    <Text style={styles.textoBotaoEmail}>
                      Enviar por e-mail
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.rotuloCampo}>Local / ocorrência</Text>
                <Text style={styles.valorCampo}>
                  {at.localDescricao || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Queixa principal</Text>
                <Text style={styles.valorCampo}>
                  {at.queixaPrincipal || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Pressão arterial</Text>
                <Text style={styles.valorCampo}>{pa}</Text>

                <Text style={styles.rotuloCampo}>
                  Frequência cardíaca
                </Text>
                <Text style={styles.valorCampo}>
                  {at.freqCardiaca ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>
                  Frequência respiratória
                </Text>
                <Text style={styles.valorCampo}>
                  {at.freqRespiratoria ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Saturação</Text>
                <Text style={styles.valorCampo}>
                  {at.saturacaoO2 ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Temperatura</Text>
                <Text style={styles.valorCampo}>
                  {at.temperatura ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Glicemia</Text>
                <Text style={styles.valorCampo}>
                  {at.glicemia ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>
                  Escala de Glasgow
                </Text>
                <Text style={styles.valorCampo}>{glasgow}</Text>

                <Text style={styles.rotuloCampo}>
                  Protocolo de triagem
                </Text>
                <Text style={styles.valorCampo}>
                  {at.triagemProtocolo || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>
                  Classificação de risco
                </Text>
                <Text style={styles.valorCampo}>
                  {at.triagemClassificacao || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>
                  Medicamentos administrados
                </Text>
                <Text style={styles.valorCampo}>
                  {formatarMedicamentosAdministrados(
                    at,
                    mapaNomesMedicamentos
                  )}
                </Text>

                <Text style={styles.rotuloCampo}>Procedimentos</Text>
                <Text style={styles.valorCampo}>
                  {at.procedimentos || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Destino</Text>
                <Text style={styles.valorCampo}>
                  {at.destino || "Não informado"}
                </Text>
              </View>
            );
          })
        )}

        <Text style={styles.textoEnvioRodape}>
          {prontuarioEnviado
            ? "Enviado ao servidor."
            : modoOffline
            ? "Salvo offline; será sincronizado após ficar online."
            : "Pendente de envio; será sincronizado."}
        </Text>

        <TouchableOpacity
          style={[
            styles.botaoSalvarTudo,
            salvandoTudo && styles.botaoDesabilitado,
          ]}
          onPress={handleSalvarTudoEVoltar}
          disabled={salvandoTudo}
        >
          <Text style={styles.textoBotaoPrincipal}>
            {salvandoTudo ? "Salvando..." : "Salvar tudo"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={modalMedicamento}
        transparent
        animationType="slide"
        onRequestClose={() => setModalMedicamento(false)}
      >
        <View style={styles.fundoModal}>
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modal}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.tituloModal}>
              Adicionar medicamento
            </Text>

            {catalogoMedicamentos.length > 0 && (
              <View style={styles.blocoCatalogoModal}>
                <Text style={styles.labelModal}>
                  Selecionar existente (ou preencha abaixo para cadastrar novo)
                </Text>

                <ScrollView
                  style={styles.listaCatalogoModal}
                  nestedScrollEnabled
                >
                  {catalogoMedicamentos.map((med) => (
                    <TouchableOpacity
                      key={med.id}
                      style={styles.itemCatalogoModal}
                      onPress={() => selecionarMedicamentoDoBanco(med)}
                    >
                      <Text style={styles.nomeCatalogoModal}>
                        {med.nome}
                      </Text>

                      {(med.principioAtivo || med.apresentacao) && (
                        <Text style={styles.detalheCatalogoModal}>
                          {[med.principioAtivo, med.apresentacao]
                            .filter(Boolean)
                            .join(" • ")}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.labelModal}>
              Nome do medicamento *
            </Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: Losartana"
              placeholderTextColor="#999"
              value={nomeMed}
              onChangeText={setNomeMed}
            />

            <Text style={styles.labelModal}>Princípio ativo</Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: Losartana potássica"
              placeholderTextColor="#999"
              value={principioAtivo}
              onChangeText={setPrincipioAtivo}
            />

            <Text style={styles.labelModal}>
              Apresentação / Miligramagem
            </Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: 50 mg"
              placeholderTextColor="#999"
              value={apresentacao}
              onChangeText={setApresentacao}
            />

            <Text style={styles.labelModal}>Dose</Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: 1 comprimido"
              placeholderTextColor="#999"
              value={doseMed}
              onChangeText={setDoseMed}
            />

            <Text style={styles.labelModal}>Frequência</Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: 1x ao dia"
              placeholderTextColor="#999"
              value={frequenciaMed}
              onChangeText={setFrequenciaMed}
            />

            <TouchableOpacity
              style={[
                styles.botaoSalvarModal,
                salvandoMed && styles.botaoDesabilitado,
              ]}
              onPress={handleSalvarMedicamentoUsoContinuo}
              disabled={salvandoMed}
            >
              <Text style={styles.textoBotaoPrincipal}>
                {salvandoMed ? "Salvando..." : "Salvar medicamento"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelarModal}
              onPress={() => setModalMedicamento(false)}
              disabled={salvandoMed}
            >
              <Text style={styles.textoCancelarModal}>
                Cancelar
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={!!modalEmailAtendimentoId}
        transparent
        animationType="fade"
        onRequestClose={() => setModalEmailAtendimentoId(null)}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modal}>
            <Text style={styles.tituloModal}>
              Enviar ficha por e-mail
            </Text>

            <Text style={styles.labelModal}>E-mail de destino</Text>

            <TextInput
              style={styles.inputModal}
              placeholder="Ex.: paciente@email.com"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
              value={emailDestino}
              onChangeText={setEmailDestino}
            />

            <TouchableOpacity
              style={[
                styles.botaoSalvarModal,
                enviandoEmail && styles.botaoDesabilitado,
              ]}
              onPress={handleConfirmarEnvioEmail}
              disabled={enviandoEmail}
            >
              <Text style={styles.textoBotaoPrincipal}>
                {enviandoEmail ? "Enviando..." : "Enviar"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelarModal}
              onPress={() => setModalEmailAtendimentoId(null)}
              disabled={enviandoEmail}
            >
              <Text style={styles.textoCancelarModal}>
                Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    padding: 24,
  },

  carregando: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
  },

  textoCarregando: {
    marginTop: 12,
    color: "#666",
  },

  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  topoDireita: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  titulo: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#E27B1D",
  },

  subtitulo: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },

  badgeRede: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },

  badgeOnline: {
    backgroundColor: "#EAF7EE",
    borderColor: "#1E8449",
  },

  badgeOffline: {
    backgroundColor: "#FFF3E6",
    borderColor: "#E27B1D",
  },

  textoBadgeRede: {
    fontSize: 11,
    fontWeight: "800",
  },

  textoBadgeOnline: {
    color: "#1E8449",
  },

  textoBadgeOffline: {
    color: "#B45309",
  },

  voltar: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 15,
  },

  conteudo: {
    flex: 1,
  },

  conteudoInterno: {
    paddingBottom: 48,
    maxWidth: 900,
    width: "100%",
    alignSelf: "center",
  },

  cardPaciente: {
    backgroundColor: "#FFF",
    padding: 18,
    borderRadius: 10,
    borderLeftWidth: 5,
    borderLeftColor: "#E27B1D",
    marginBottom: 16,
  },

  nomePaciente: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 6,
  },

  infoPaciente: {
    fontSize: 13,
    color: "#555",
    marginTop: 3,
  },

  botaoNovoAtendimento: {
    backgroundColor: "#E27B1D",
    padding: 14,
    borderRadius: 9,
    alignItems: "center",
    marginBottom: 20,
  },

  textoBotaoPrincipal: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 15,
  },

  tituloSecao: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
    marginTop: 6,
  },

  cardSecao: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    marginBottom: 18,
  },

  itemListaMed: {
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
  },

  botaoAdicionarMed: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#E27B1D",
    alignItems: "center",
  },

  textoBotaoAdicionarMed: {
    color: "#E27B1D",
    fontWeight: "700",
    fontSize: 13,
  },

  cardAtendimento: {
    backgroundColor: "#FFF",
    padding: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    marginBottom: 14,
  },

  tituloAtendimento: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#222",
  },

  dataAtendimento: {
    fontSize: 12,
    color: "#777",
    marginTop: 2,
    marginBottom: 12,
  },

  acoesFicha: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
    flexWrap: "wrap",
  },

  botaoPdf: {
    backgroundColor: "#2C3E50",
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },

  textoBotaoPdf: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 13,
  },

  botaoEmail: {
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#E27B1D",
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },

  textoBotaoEmail: {
    color: "#E27B1D",
    fontWeight: "700",
    fontSize: 13,
  },

  rotuloCampo: {
    fontSize: 12,
    fontWeight: "700",
    color: "#666",
    marginTop: 8,
  },

  valorCampo: {
    fontSize: 14,
    color: "#222",
    marginTop: 2,
  },

  textoEnvioRodape: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 12,
  },

  botaoSalvarTudo: {
    backgroundColor: "#1E8449",
    padding: 14,
    borderRadius: 9,
    alignItems: "center",
  },

  botaoDesabilitado: {
    opacity: 0.6,
  },

  fundoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  modalScroll: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "90%",
  },

  modal: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 22,
  },

  tituloModal: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 12,
  },

  blocoCatalogoModal: {
    marginBottom: 12,
  },

  listaCatalogoModal: {
    maxHeight: 150,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 8,
    padding: 6,
  },

  itemCatalogoModal: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F2F2",
  },

  nomeCatalogoModal: {
    fontSize: 14,
    fontWeight: "700",
    color: "#222",
  },

  detalheCatalogoModal: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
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

  botaoSalvarModal: {
    backgroundColor: "#E27B1D",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 18,
  },

  botaoCancelarModal: {
    padding: 12,
    alignItems: "center",
    marginTop: 6,
  },

  textoCancelarModal: {
    color: "#777",
    fontWeight: "600",
  },
});
