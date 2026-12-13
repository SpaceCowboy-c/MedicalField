import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
} from "react-native";

import * as Crypto from "expo-crypto";

import { Profissional } from "../../services/auth_service";
import {
  buscarMedicamentos,
  criarProntuario,
  atualizarProntuario,
  criarAtendimento,
  Medicamento,
  MedicamentoAdministradoPayload,
} from "../../services/medicalfield_service";

import {
  PessoaLocal,
  ProntuarioLocal,
  AtendimentoLocal,
  buscarProntuarioPorPessoa,
  salvarProntuario,
  salvarAtendimentoLocal,
  salvarMedicamentoLocal,
  buscarMedicamentosLocais,
  atualizarCatalogoMedicamentosLocais,
} from "../../database";

type Props = {
  profissional: Profissional;
  token: string;
  paciente?: PessoaLocal | null;
  modoOffline?: boolean;
  aoVoltar: () => void;
};

type MedicamentoAdministradoItem = {
  id: string;
  medicamentoId: number;
  nome: string;
  miligramagem?: string | null;
  dose: string;
  unidade: "mg" | "mcg" | "g" | "mL" | "UI";
  via: string;
  administradoEm: string;
};

type AvisoModal = {
  tipo: "sucesso" | "alerta" | "erro";
  titulo: string;
  mensagem: string;
  aoFechar?: () => void;
} | null;

const TIPOS_SANGUINEOS_VALIDOS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const PROTOCOLOS_TRIAGEM = ["MANCHESTER", "START"] as const;

const CORES_TRIAGEM: Array<{
  cor: "VERMELHO" | "LARANJA" | "AMARELO" | "VERDE" | "AZUL" | "PRETO";
  label: string;
  bg: string;
  borda: string;
  texto: string;
}> = [
  {
    cor: "VERMELHO",
    label: "Vermelho",
    bg: "#FEE2E2",
    borda: "#DC2626",
    texto: "#991B1B",
  },
  {
    cor: "LARANJA",
    label: "Laranja",
    bg: "#FFEDD5",
    borda: "#EA580C",
    texto: "#9A3412",
  },
  {
    cor: "AMARELO",
    label: "Amarelo",
    bg: "#FEF9C3",
    borda: "#CA8A04",
    texto: "#854D0E",
  },
  {
    cor: "VERDE",
    label: "Verde",
    bg: "#DCFCE7",
    borda: "#16A34A",
    texto: "#166534",
  },
  {
    cor: "AZUL",
    label: "Azul",
    bg: "#DBEAFE",
    borda: "#2563EB",
    texto: "#1E40AF",
  },
  {
    cor: "PRETO",
    label: "Preto",
    bg: "#E5E7EB",
    borda: "#374151",
    texto: "#111827",
  },
];

const CLASSIFICACOES_VALIDAS = CORES_TRIAGEM.map((c) => c.cor);

function normalizarProtocolo(valor?: string | null): string | null {
  if (!valor) return null;
  const limpo = valor.trim().toUpperCase();
  return PROTOCOLOS_TRIAGEM.includes(limpo as any) ? limpo : null;
}

function normalizarClassificacao(valor?: string | null): string | null {
  if (!valor) return null;
  const limpo = valor.trim().toUpperCase();
  return CLASSIFICACOES_VALIDAS.includes(limpo as any) ? limpo : null;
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

function normalizarTipoSanguineo(valor?: string | null): string | null {
  if (!valor) return null;
  const limpo = valor.trim().toUpperCase();
  return TIPOS_SANGUINEOS_VALIDOS.includes(limpo) ? limpo : null;
}

function normalizarTexto(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatarUsoContinuoParaExibicao(
  usoContinuo?: string | null
): string {
  if (!usoContinuo?.trim()) return "";

  try {
    const parsed = JSON.parse(usoContinuo);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          const partes = [
            item?.nome,
            item?.dose ? `Dose: ${item.dose}` : null,
            item?.frequencia ? `Freq.: ${item.frequencia}` : null,
          ].filter(Boolean);
          return partes.join(" - ");
        })
        .filter(Boolean)
        .join("; ");
    }
  } catch {
    // Mantém texto puro caso não seja JSON
  }

  return usoContinuo;
}

function parseInteiroSeguro(valor: string): number | null {
  const limpo = valor.replace(",", ".").trim();
  if (!limpo) return null;
  const num = Number(limpo);
  if (Number.isNaN(num)) return null;
  return Math.trunc(num);
}

function parseDecimalSeguro(valor: string): number | null {
  const limpo = valor.replace(",", ".").trim();
  if (!limpo) return null;
  const num = Number(limpo);
  return Number.isNaN(num) ? null : num;
}

function dividirPressao(pressao: string): {
  sistolica: number | null;
  diastolica: number | null;
} {
  const partes = pressao.split(/[xX/]/).map((p) => p.trim());
  if (partes.length < 2) {
    return { sistolica: null, diastolica: null };
  }
  return {
    sistolica: parseInteiroSeguro(partes[0]),
    diastolica: parseInteiroSeguro(partes[1]),
  };
}

export default function AtendimentoScreen({
  profissional,
  token,
  paciente,
  modoOffline = false,
  aoVoltar,
}: Props) {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [avisoModal, setAvisoModal] = useState<AvisoModal>(null);

  const [prontuario, setProntuario] = useState<ProntuarioLocal | null>(null);

  const [tipoSanguineo, setTipoSanguineo] = useState("");
  const [dropdownSangueAberto, setDropdownSangueAberto] = useState(false);

  const [alergias, setAlergias] = useState("");
  const [condicoesCronicas, setCondicoesCronicas] = useState("");
  const [usoContinuo, setUsoContinuo] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [queixaPrincipal, setQueixaPrincipal] = useState("");
  const [localDescricao, setLocalDescricao] = useState("");

  const [pressaoArterial, setPressaoArterial] = useState("");
  const [frequenciaCardiaca, setFrequenciaCardiaca] = useState("");
  const [frequenciaRespiratoria, setFrequenciaRespiratoria] = useState("");
  const [saturacao, setSaturacao] = useState("");
  const [temperatura, setTemperatura] = useState("");
  const [glicemia, setGlicemia] = useState("");

  const [glasgowOcular, setGlasgowOcular] = useState("");
  const [glasgowVerbal, setGlasgowVerbal] = useState("");
  const [glasgowMotora, setGlasgowMotora] = useState("");

  const [triagemProtocolo, setTriagemProtocolo] = useState<string>("MANCHESTER");
  const [triagemClassificacao, setTriagemClassificacao] = useState<string>("");

  const [catalogoMedicamentos, setCatalogoMedicamentos] = useState<
    Medicamento[]
  >([]);
  const [carregandoMedicamentos, setCarregandoMedicamentos] = useState(false);
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [buscaMedicamento, setBuscaMedicamento] = useState("");
  const [medicamentoAtivo, setMedicamentoAtivo] = useState<Medicamento | null>(
    null
  );
  const [doseAdmin, setDoseAdmin] = useState("");
  const [unidadeAdmin, setUnidadeAdmin] = useState<
    "mg" | "mcg" | "g" | "mL" | "UI"
  >("mg");
  const [viaAdmin, setViaAdmin] = useState("");
  const [medicamentosSelecionados, setMedicamentosSelecionados] = useState<
    MedicamentoAdministradoItem[]
  >([]);

  const [modalNovoMedAberto, setModalNovoMedAberto] = useState(false);
  const [novoMedNome, setNovoMedNome] = useState("");
  const [novoMedMiligramagem, setNovoMedMiligramagem] = useState("");

  const [medicamentosAdministrados, setMedicamentosAdministrados] =
    useState("");
  const [procedimentos, setProcedimentos] = useState("");
  const [destino, setDestino] = useState("");

  function mostrarAviso(
    tipo: "sucesso" | "alerta" | "erro",
    titulo: string,
    mensagem: string,
    aoFechar?: () => void
  ) {
    setAvisoModal({ tipo, titulo, mensagem, aoFechar });
  }

  async function carregarCatalogoMedicamentos() {
    try {
      setCarregandoMedicamentos(true);

      let locais = await buscarMedicamentosLocais();

      if (token && !modoOffline) {
        try {
          const dados = await buscarMedicamentos(token);

          if (Array.isArray(dados)) {
            const medicamentosApi = dados.map((item) => ({
              id: item.id,
              nome: item.nome,
              principioAtivo: item.principioAtivo ?? null,
              apresentacao: item.apresentacao ?? null,
              miligramagem: item.apresentacao ?? null,
              sincronizado: 1,
            }));

            await atualizarCatalogoMedicamentosLocais(medicamentosApi);
            locais = await buscarMedicamentosLocais();
          }
        } catch (erroApi) {
          console.warn(
            "Não foi possível atualizar medicamentos pela API. Utilizando catálogo local:",
            erroApi
          );
        }
      }

      const combinados: Medicamento[] = locais.map((m) => ({
        id: m.id,
        nome: m.nome,
        principioAtivo: m.principioAtivo ?? null,
        apresentacao: m.apresentacao ?? m.miligramagem ?? null,
        doseMaximaDiaMg: null,
        contraindicacoes: null,
      }));

      combinados.sort((a, b) => a.nome.localeCompare(b.nome));
      setCatalogoMedicamentos(combinados);
    } catch (erro) {
      console.error("Erro ao carregar catálogo de medicamentos:", erro);
    } finally {
      setCarregandoMedicamentos(false);
    }
  }

  async function carregarProntuario() {
    if (!paciente?.id) {
      setCarregando(false);
      return;
    }

    try {
      setCarregando(true);

      const resultado = await buscarProntuarioPorPessoa(paciente.id);

      if (resultado) {
        setProntuario(resultado);
        setTipoSanguineo(
          normalizarTipoSanguineo(resultado.tipoSanguineo) || ""
        );
        setAlergias(resultado.alergias || "");
        setCondicoesCronicas(resultado.condicoesCronicas || "");
        setUsoContinuo(formatarUsoContinuoParaExibicao(resultado.usoContinuo));
        setObservacoes(resultado.observacoes || "");
      }
    } catch (erro) {
      console.error("Erro ao carregar prontuário:", erro);
      mostrarAviso("erro", "Erro", "Não foi possível carregar o prontuário.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    if (!paciente?.id) {
      setCarregando(false);
      return;
    }

    carregarProntuario();
    carregarCatalogoMedicamentos();
  }, [paciente?.id, token, modoOffline]);

  function montarResumoMedicamentos(
    lista: MedicamentoAdministradoItem[]
  ): string {
    return lista
      .map((item) => {
        const extras = [
          item.miligramagem?.trim() ? item.miligramagem.trim() : null,
          item.dose.trim() ? `Dose: ${item.dose.trim()} ${item.unidade}` : null,
          item.via.trim() ? `via ${item.via.trim()}` : null,
        ]
          .filter(Boolean)
          .join(", ");

        return extras ? `${item.nome} (${extras})` : item.nome;
      })
      .join("; ");
  }

  function escolherMedicamentoDoDropdown(med: Medicamento) {
    setMedicamentoAtivo(med);
    setDoseAdmin("");
    setUnidadeAdmin("mg");
    setViaAdmin("");
    setDropdownAberto(false);
  }

  async function salvarNovoMedicamentoPadrao() {
    if (!novoMedNome.trim()) {
      mostrarAviso("alerta", "Atenção", "Informe o nome do medicamento.");
      return;
    }
    if (!novoMedMiligramagem.trim()) {
      mostrarAviso(
        "alerta",
        "Atenção",
        "Informe a miligramagem do medicamento."
      );
      return;
    }

    const idGerado = -Math.floor(Date.now() % 1000000000);
    const nomeLimpo = novoMedNome.trim();
    const mgLimpa = novoMedMiligramagem.trim();

    try {
      await salvarMedicamentoLocal(
        {
          id: idGerado,
          nome: nomeLimpo,
          miligramagem: mgLimpa,
          apresentacao: mgLimpa,
          sincronizado: 0,
        },
        0
      );
    } catch (erro) {
      console.warn("Erro ao persistir medicamento localmente:", erro);
    }

    const novoCatalogoItem: Medicamento = {
      id: idGerado,
      nome: nomeLimpo,
      principioAtivo: null,
      apresentacao: mgLimpa,
      doseMaximaDiaMg: null,
      contraindicacoes: null,
    };

    setCatalogoMedicamentos((prev) =>
      [...prev, novoCatalogoItem].sort((a, b) => a.nome.localeCompare(b.nome))
    );
    setBuscaMedicamento("");
    setMedicamentoAtivo(novoCatalogoItem);
    setNovoMedNome("");
    setNovoMedMiligramagem("");
    setModalNovoMedAberto(false);
    setDropdownAberto(true);
  }

  function adicionarMedicamentoAoAtendimento() {
    if (!medicamentoAtivo) return;

    const valorDose = parseDecimalSeguro(doseAdmin);
    if (!valorDose || valorDose <= 0) {
      mostrarAviso(
        "alerta",
        "Atenção",
        "Informe uma dose numérica maior que zero (ex.: 500)."
      );
      return;
    }

    const viaLimpa = viaAdmin
      .replace(/[^A-Za-zÀ-ÿ ]/g, "")
      .trim()
      .slice(0, 30);

    const novoItem: MedicamentoAdministradoItem = {
      id: gerarIdSeguro(),
      medicamentoId: medicamentoAtivo.id,
      nome: medicamentoAtivo.nome,
      miligramagem: medicamentoAtivo.apresentacao ?? null,
      dose: String(valorDose),
      unidade: unidadeAdmin,
      via: viaLimpa || "VO",
      administradoEm: new Date().toISOString(),
    };

    const atualizados = [...medicamentosSelecionados, novoItem];
    setMedicamentosSelecionados(atualizados);
    setMedicamentosAdministrados(montarResumoMedicamentos(atualizados));
    setMedicamentoAtivo(null);
    setDoseAdmin("");
    setViaAdmin("");
  }

  function removerMedicamentoSelecionado(id: string) {
    const atualizados = medicamentosSelecionados.filter((item) => item.id !== id);
    setMedicamentosSelecionados(atualizados);
    setMedicamentosAdministrados(montarResumoMedicamentos(atualizados));
  }

  async function handleSalvarAtendimento() {
    if (!paciente?.id) {
      mostrarAviso("erro", "Erro", "Paciente não identificado.");
      return;
    }

    try {
      setSalvando(true);
      const agora = new Date().toISOString();
      const prontuarioExistente =
        prontuario ?? (await buscarProntuarioPorPessoa(paciente.id));
      const prontuarioId = prontuarioExistente?.id || gerarIdSeguro();

      const tipoSangValidado = normalizarTipoSanguineo(tipoSanguineo);
      const prontuarioPayload: ProntuarioLocal = {
        id: prontuarioId,
        pessoaId: paciente.id,
        tipoSanguineo: tipoSangValidado,
        alergias: alergias.trim() || null,
        condicoesCronicas: condicoesCronicas.trim() || null,
        usoContinuo: usoContinuo.trim() || null,
        observacoes: observacoes.trim() || null,
        atualizadoEm: agora,
        sincronizado: 0,
      };

      const { sistolica, diastolica } = dividirPressao(pressaoArterial);
      const medsPayload: MedicamentoAdministradoPayload[] =
        medicamentosSelecionados
          .filter((m) => m.medicamentoId > 0)
          .map((m) => ({
            medicamentoId: m.medicamentoId,
            dose: Number(m.dose) || 1,
            unidade: m.unidade,
            via: m.via || null,
            administradoEm: m.administradoEm || agora,
          }));

      const resumoMeds =
        medicamentosAdministrados.trim() ||
        montarResumoMedicamentos(medicamentosSelecionados) ||
        null;

      const protocoloValidado = normalizarProtocolo(triagemProtocolo);
      const classificacaoValidada = normalizarClassificacao(
        triagemClassificacao
      );

      const atendimentoId = gerarIdSeguro();
      const dadosAtendimento: Record<string, unknown> = {
        pessoaId: paciente.id,
        prontuarioId,
        dataHora: agora,
        localDescricao: localDescricao.trim() || null,
        queixaPrincipal: queixaPrincipal.trim() || null,
        pressaoSistolica: sistolica,
        pressaoDiastolica: diastolica,
        freqCardiaca: parseInteiroSeguro(frequenciaCardiaca),
        freqRespiratoria: parseInteiroSeguro(frequenciaRespiratoria),
        saturacaoO2: parseInteiroSeguro(saturacao),
        temperatura: parseDecimalSeguro(temperatura),
        glicemia: parseDecimalSeguro(glicemia),
        glasgowOcular: parseInteiroSeguro(glasgowOcular),
        glasgowVerbal: parseInteiroSeguro(glasgowVerbal),
        glasgowMotora: parseInteiroSeguro(glasgowMotora),
        triagemProtocolo: protocoloValidado,
        triagemClassificacao: classificacaoValidada,
        medicamentos: medsPayload,
        medicamentosAdministrados: resumoMeds,
        procedimentos: procedimentos.trim() || null,
        destino: destino.trim() || null,
        atualizadoEm: agora,
      };

      const atendimentoLocalObj: AtendimentoLocal = {
        id: atendimentoId,
        prontuarioId,
        dados: dadosAtendimento,
        sincronizado: 0,
      };

      let enviadoOnline = false;
      let erroOnline: string | null = null;

      if (!modoOffline && token) {
        try {
          if (prontuarioExistente?.id) {
            try {
              await atualizarProntuario(token, prontuarioId, {
                id: prontuarioId,
                pessoaId: paciente.id,
                tipoSanguineo: tipoSangValidado,
                alergias: prontuarioPayload.alergias ?? null,
                condicoesCronicas: prontuarioPayload.condicoesCronicas ?? null,
                usoContinuo: prontuarioPayload.usoContinuo ?? null,
                observacoes: prontuarioPayload.observacoes ?? null,
                atualizadoEm: agora,
              });
            } catch {
              await criarProntuario(token, {
                id: prontuarioId,
                pessoaId: paciente.id,
                tipoSanguineo: tipoSangValidado,
                alergias: prontuarioPayload.alergias ?? null,
                condicoesCronicas: prontuarioPayload.condicoesCronicas ?? null,
                usoContinuo: prontuarioPayload.usoContinuo ?? null,
                observacoes: prontuarioPayload.observacoes ?? null,
                atualizadoEm: agora,
              });
            }
          } else {
            await criarProntuario(token, {
              id: prontuarioId,
              pessoaId: paciente.id,
              tipoSanguineo: tipoSangValidado,
              alergias: prontuarioPayload.alergias ?? null,
              condicoesCronicas: prontuarioPayload.condicoesCronicas ?? null,
              usoContinuo: prontuarioPayload.usoContinuo ?? null,
              observacoes: prontuarioPayload.observacoes ?? null,
              atualizadoEm: agora,
            });
          }

          await criarAtendimento(token, {
            id: atendimentoId,
            prontuarioId,
            dataHora: agora,
            localDescricao: dadosAtendimento.localDescricao as string | null,
            queixaPrincipal: dadosAtendimento.queixaPrincipal as string | null,
            pressaoSistolica: sistolica,
            pressaoDiastolica: diastolica,
            freqCardiaca: dadosAtendimento.freqCardiaca as number | null,
            freqRespiratoria: dadosAtendimento.freqRespiratoria as number | null,
            saturacaoO2: dadosAtendimento.saturacaoO2 as number | null,
            temperatura: dadosAtendimento.temperatura as number | null,
            glicemia: dadosAtendimento.glicemia as number | null,
            glasgowOcular: dadosAtendimento.glasgowOcular as number | null,
            glasgowVerbal: dadosAtendimento.glasgowVerbal as number | null,
            glasgowMotora: dadosAtendimento.glasgowMotora as number | null,
            triagemProtocolo: protocoloValidado,
            triagemClassificacao: classificacaoValidada,
            medicamentos: medsPayload,
            procedimentos: dadosAtendimento.procedimentos as string | null,
            destino: dadosAtendimento.destino as string | null,
            atualizadoEm: agora,
          });

          enviadoOnline = true;
        } catch (erroApi) {
          erroOnline =
            erroApi instanceof Error
              ? erroApi.message
              : "Falha ao enviar ao servidor";
          console.warn("Falha ao enviar atendimento online:", erroApi);
        }
      }

      await salvarProntuario(prontuarioPayload, enviadoOnline ? 1 : 0);
      await salvarAtendimentoLocal(atendimentoLocalObj, enviadoOnline ? 1 : 0);
      setProntuario({
        ...prontuarioPayload,
        sincronizado: enviadoOnline ? 1 : 0,
      });

      if (enviadoOnline) {
        mostrarAviso(
          "sucesso",
          "Atendimento enviado",
          "Atendimento e prontuário enviados ao servidor.",
          aoVoltar
        );
      } else if (modoOffline) {
        mostrarAviso(
          "alerta",
          "Salvo para sincronização",
          "Será sincronizado após ficar online.",
          aoVoltar
        );
      } else {
        mostrarAviso(
          "alerta",
          "Pendente de sincronização",
          `Em Modo Online, não foi possível enviar ao servidor (${erroOnline}). Clique em Sincronizar para tentar novamente.`,
          aoVoltar
        );
      }
    } catch (erro) {
      mostrarAviso(
        "erro",
        "Erro ao salvar",
        erro instanceof Error
          ? erro.message
          : "Não foi possível salvar o atendimento."
      );
    } finally {
      setSalvando(false);
    }
  }

  const medicamentosFiltrados = catalogoMedicamentos.filter((med) => {
    const termo = normalizarTexto(buscaMedicamento);
    if (!termo) return true;
    return (
      normalizarTexto(med.nome).includes(termo) ||
      normalizarTexto(med.principioAtivo || "").includes(termo) ||
      normalizarTexto(med.apresentacao || "").includes(termo)
    );
  });

  if (carregando) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator size="large" color="#E27B1D" />
        <Text style={styles.textoCarregando}>Carregando atendimento...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>Atendimento de emergência</Text>
          <Text style={styles.subtitulo}>
            {modoOffline ? "Modo Offline" : "Modo Online"}
          </Text>
        </View>
        <TouchableOpacity onPress={aoVoltar}>
          <Text style={styles.voltar}>Voltar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.formulario}
        contentContainerStyle={styles.formularioConteudo}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardPaciente}>
          <Text style={styles.labelCard}>Paciente</Text>
          <Text style={styles.nomePaciente}>
            {paciente?.nome || "Paciente não identificado"}
          </Text>
          <Text style={styles.cpfPaciente}>
            CPF: {paciente?.cpf || "Não informado"}
          </Text>
          <Text style={styles.cpfPaciente}>
            Nascimento: {paciente?.dataNascimento || "Não informado"}
          </Text>
          <Text style={styles.cpfPaciente}>
            Sexo: {paciente?.sexo || "Não informado"}
          </Text>
          <Text style={styles.cpfPaciente}>
            Telefone: {paciente?.telefone || "Não informado"}
          </Text>
          <Text style={styles.cpfPaciente}>
            E-mail: {paciente?.email || "Não informado"}
          </Text>
          <Text style={styles.profissionalTexto}>
            Profissional: {profissional?.nome || "Socorrista"}
          </Text>
        </View>

        <Text style={styles.secao}>Dados do prontuário</Text>

        <Text style={styles.label}>Tipo sanguíneo</Text>
        <TouchableOpacity
          style={styles.seletorDropdown}
          onPress={() => setDropdownSangueAberto((prev) => !prev)}
        >
          <Text style={styles.textoSeletor}>
            {tipoSanguineo || "Selecione o tipo sanguíneo..."}
          </Text>
          <Text style={styles.linkDropdown}>
            {dropdownSangueAberto ? "Fechar" : "Selecionar"}
          </Text>
        </TouchableOpacity>

        {dropdownSangueAberto && (
          <View style={styles.listaDropdown}>
            {TIPOS_SANGUINEOS_VALIDOS.map((tipo) => (
              <TouchableOpacity
                key={tipo}
                style={styles.itemDropdown}
                onPress={() => {
                  setTipoSanguineo(tipo);
                  setDropdownSangueAberto(false);
                }}
              >
                <Text style={styles.nomeMedItem}>{tipo}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.label}>Alergias</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Dipirona, Penicilina"
          placeholderTextColor="#999"
          value={alergias}
          onChangeText={setAlergias}
        />

        <Text style={styles.label}>Condições crônicas</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Hipertensão, Diabetes"
          placeholderTextColor="#999"
          value={condicoesCronicas}
          onChangeText={setCondicoesCronicas}
        />

        <Text style={styles.label}>Medicamentos de uso contínuo</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Losartana 50mg"
          placeholderTextColor="#999"
          value={usoContinuo}
          onChangeText={setUsoContinuo}
        />

        <Text style={styles.label}>Observações do prontuário</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          multiline
          placeholder="Observações clínicas relevantes..."
          placeholderTextColor="#999"
          value={observacoes}
          onChangeText={setObservacoes}
        />

        <Text style={styles.secao}>Ocorrência e sinais vitais</Text>

        <Text style={styles.label}>Local da ocorrência</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Av. Borges de Medeiros, 1500"
          placeholderTextColor="#999"
          value={localDescricao}
          onChangeText={setLocalDescricao}
        />

        <Text style={styles.label}>Queixa principal</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          multiline
          placeholder="Descreva a queixa principal..."
          placeholderTextColor="#999"
          value={queixaPrincipal}
          onChangeText={setQueixaPrincipal}
        />

        <Text style={styles.label}>Pressão arterial (mmHg)</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: 120/80"
          placeholderTextColor="#999"
          value={pressaoArterial}
          onChangeText={setPressaoArterial}
        />

        <Text style={styles.label}>Frequência cardíaca (bpm)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 80"
          placeholderTextColor="#999"
          value={frequenciaCardiaca}
          onChangeText={setFrequenciaCardiaca}
        />

        <Text style={styles.label}>Frequência respiratória (irpm)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 16"
          placeholderTextColor="#999"
          value={frequenciaRespiratoria}
          onChangeText={setFrequenciaRespiratoria}
        />

        <Text style={styles.label}>Saturação O2 (%)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 98"
          placeholderTextColor="#999"
          value={saturacao}
          onChangeText={setSaturacao}
        />

        <Text style={styles.label}>Temperatura (°C)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 36.5"
          placeholderTextColor="#999"
          value={temperatura}
          onChangeText={setTemperatura}
        />

        <Text style={styles.label}>Glicemia (mg/dL)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 95"
          placeholderTextColor="#999"
          value={glicemia}
          onChangeText={setGlicemia}
        />

        <Text style={styles.secao}>Glasgow e triagem</Text>

        <Text style={styles.label}>Glasgow Ocular (1 a 4)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 4"
          placeholderTextColor="#999"
          value={glasgowOcular}
          onChangeText={setGlasgowOcular}
        />

        <Text style={styles.label}>Glasgow Verbal (1 a 5)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 5"
          placeholderTextColor="#999"
          value={glasgowVerbal}
          onChangeText={setGlasgowVerbal}
        />

        <Text style={styles.label}>Glasgow Motora (1 a 6)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Ex.: 6"
          placeholderTextColor="#999"
          value={glasgowMotora}
          onChangeText={setGlasgowMotora}
        />

        <Text style={styles.label}>Protocolo de triagem</Text>
        <View style={styles.linhaProtocolos}>
          {PROTOCOLOS_TRIAGEM.map((proto) => {
            const ativo = triagemProtocolo.toUpperCase() === proto;
            return (
              <TouchableOpacity
                key={proto}
                style={[
                  styles.chipProtocolo,
                  ativo && styles.chipProtocoloAtivo,
                ]}
                onPress={() => setTriagemProtocolo(proto)}
              >
                <Text
                  style={[
                    styles.textoChipProtocolo,
                    ativo && styles.textoChipProtocoloAtivo,
                  ]}
                >
                  {proto}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Classificação de risco</Text>
        <View style={styles.gradeCores}>
          {CORES_TRIAGEM.map((item) => {
            const selecionada =
              triagemClassificacao.trim().toUpperCase() === item.cor;
            return (
              <TouchableOpacity
                key={item.cor}
                style={[
                  styles.cardCor,
                  {
                    backgroundColor: item.bg,
                    borderColor: selecionada ? "#111827" : item.borda,
                    borderWidth: selecionada ? 2.5 : 1.5,
                  },
                ]}
                onPress={() =>
                  setTriagemClassificacao((prev) =>
                    prev.trim().toUpperCase() === item.cor ? "" : item.cor
                  )
                }
              >
                <View
                  style={[
                    styles.bolinhaCor,
                    { backgroundColor: item.borda },
                  ]}
                />
                <Text style={[styles.textoCardCor, { color: item.texto }]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.secao}>Conduta e encaminhamento</Text>

        <View style={styles.linhaTopoMed}>
          <Text style={styles.label}>Selecionar medicamento</Text>
          <TouchableOpacity onPress={() => setDropdownAberto((prev) => !prev)}>
            <Text style={styles.linkDropdown}>
              {dropdownAberto ? "Fechar lista" : "Abrir dropdown"}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.seletorDropdown}
          onPress={() => setDropdownAberto((prev) => !prev)}
        >
          <Text style={styles.textoSeletor}>
            {medicamentoAtivo
              ? medicamentoAtivo.nome
              : "Selecione um medicamento ou cadastre um novo..."}
          </Text>
          <Text style={styles.linkDropdown}>▼</Text>
        </TouchableOpacity>

        {dropdownAberto && (
          <View style={styles.listaDropdown}>
            <TextInput
              style={styles.inputBuscaMed}
              placeholder="Buscar por nome, princípio ativo ou miligramagem..."
              placeholderTextColor="#999"
              value={buscaMedicamento}
              onChangeText={setBuscaMedicamento}
            />

            {carregandoMedicamentos ? (
              <Text style={styles.textoSecundarioMed}>
                Carregando medicamentos...
              </Text>
            ) : (
              medicamentosFiltrados.map((med) => (
                <TouchableOpacity
                  key={med.id}
                  style={styles.itemDropdown}
                  onPress={() => escolherMedicamentoDoDropdown(med)}
                >
                  <Text style={styles.nomeMedItem}>{med.nome}</Text>
                  {(med.principioAtivo || med.apresentacao) && (
                    <Text style={styles.detalheMedItem}>
                      {[med.principioAtivo, med.apresentacao]
                        .filter(Boolean)
                        .join(" • ")}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}

            <TouchableOpacity
              style={styles.botaoNovoMedLista}
              onPress={() => setModalNovoMedAberto(true)}
            >
              <Text style={styles.textoNovoMedLista}>
                + Medicamento não encontrado? Digite aqui
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {medicamentoAtivo && (
          <View style={styles.boxConfigMed}>
            <Text style={styles.nomeMedAtivo}>{medicamentoAtivo.nome}</Text>
            <Text style={styles.label}>Dose</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder="Ex.: 5"
              placeholderTextColor="#999"
              value={doseAdmin}
              onChangeText={setDoseAdmin}
            />

            <Text style={styles.label}>Unidade</Text>
            <View style={styles.linhaUnidades}>
              {(["mg", "mcg", "g", "mL", "UI"] as const).map((un) => (
                <TouchableOpacity
                  key={un}
                  style={[
                    styles.chipUnidade,
                    unidadeAdmin === un && styles.chipUnidadeAtivo,
                  ]}
                  onPress={() => setUnidadeAdmin(un)}
                >
                  <Text
                    style={[
                      styles.textoChipUnidade,
                      unidadeAdmin === un && styles.textoChipUnidadeAtivo,
                    ]}
                  >
                    {un}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Via de administração</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: EV, IM, VO"
              placeholderTextColor="#999"
              value={viaAdmin}
              onChangeText={setViaAdmin}
            />

            <TouchableOpacity
              style={styles.botaoAddMed}
              onPress={adicionarMedicamentoAoAtendimento}
            >
              <Text style={styles.textoAddMed}>Adicionar ao atendimento</Text>
            </TouchableOpacity>
          </View>
        )}

        {medicamentosSelecionados.map((item) => (
          <View key={item.id} style={styles.pillMed}>
            <Text style={styles.textoPillMed}>
              {item.nome} • {item.dose} {item.unidade} • {item.via}
            </Text>
            <TouchableOpacity
              onPress={() => removerMedicamentoSelecionado(item.id)}
            >
              <Text style={styles.acaoRemover}>Remover</Text>
            </TouchableOpacity>
          </View>
        ))}

        <Text style={styles.label}>Medicamentos administrados</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          multiline
          placeholder="Resumo dos medicamentos administrados..."
          placeholderTextColor="#999"
          value={medicamentosAdministrados}
          onChangeText={setMedicamentosAdministrados}
        />

        <Text style={styles.label}>Procedimentos realizados</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          multiline
          placeholder="Ex.: Oxigenoterapia, acesso venoso..."
          placeholderTextColor="#999"
          value={procedimentos}
          onChangeText={setProcedimentos}
        />

        <Text style={styles.label}>Destino</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Hospital de Pronto Socorro"
          placeholderTextColor="#999"
          value={destino}
          onChangeText={setDestino}
        />

        <TouchableOpacity
          style={[styles.botaoSalvar, salvando && styles.botaoDesabilitado]}
          onPress={handleSalvarAtendimento}
          disabled={salvando}
        >
          <Text style={styles.textoBotaoSalvar}>
            {salvando ? "Salvando..." : "Salvar atendimento"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={modalNovoMedAberto}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setModalNovoMedAberto(false);
        }}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modalBox}>
            <Text style={styles.tituloModal}>Novo medicamento</Text>
            <Text style={styles.label}>Nome do medicamento *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Dipirona"
              placeholderTextColor="#999"
              value={novoMedNome}
              onChangeText={setNovoMedNome}
            />
            <Text style={styles.label}>Miligramagem / Apresentação *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 500 mg"
              placeholderTextColor="#999"
              value={novoMedMiligramagem}
              onChangeText={setNovoMedMiligramagem}
            />
            <TouchableOpacity
              style={styles.botaoSalvar}
              onPress={salvarNovoMedicamentoPadrao}
            >
              <Text style={styles.textoBotaoSalvar}>Salvar medicamento</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.botaoCancelarModal}
              onPress={() => setModalNovoMedAberto(false)}
            >
              <Text style={styles.textoCancelarModal}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!avisoModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          const cb = avisoModal?.aoFechar;
          setAvisoModal(null);
          if (cb) cb();
        }}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modalBox}>
            <Text style={styles.tituloModal}>{avisoModal?.titulo}</Text>
            <Text style={styles.mensagemModal}>{avisoModal?.mensagem}</Text>
            <TouchableOpacity
              style={styles.botaoSalvar}
              onPress={() => {
                const cb = avisoModal?.aoFechar;
                setAvisoModal(null);
                if (cb) cb();
              }}
            >
              <Text style={styles.textoBotaoSalvar}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA", padding: 24 },
  carregando: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
  },
  textoCarregando: { marginTop: 12, color: "#666" },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  titulo: { fontSize: 25, fontWeight: "bold", color: "#222" },
  subtitulo: { fontSize: 13, color: "#666", marginTop: 2 },
  voltar: { color: "#E27B1D", fontWeight: "bold", fontSize: 15 },
  formulario: { flex: 1 },
  formularioConteudo: {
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
    marginBottom: 18,
  },
  labelCard: { fontSize: 12, color: "#777", fontWeight: "600" },
  nomePaciente: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
    marginTop: 4,
    marginBottom: 4,
  },
  cpfPaciente: { fontSize: 13, color: "#555", marginTop: 3 },
  profissionalTexto: {
    fontSize: 13,
    color: "#555",
    marginTop: 6,
    fontWeight: "600",
  },
  secao: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#333",
    marginTop: 22,
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: "#222",
  },
  textArea: { minHeight: 76, textAlignVertical: "top" },
  linhaProtocolos: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  chipProtocolo: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
    backgroundColor: "#FFF",
  },
  chipProtocoloAtivo: {
    backgroundColor: "#FFF3E6",
    borderColor: "#E27B1D",
  },
  textoChipProtocolo: { fontSize: 13, fontWeight: "700", color: "#555" },
  textoChipProtocoloAtivo: { color: "#E27B1D" },
  gradeCores: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  cardCor: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    minWidth: 118,
    gap: 8,
  },
  bolinhaCor: {
    width: 12,
    height: 12,
    borderRadius: 999,
  },
  textoCardCor: {
    fontSize: 13,
    fontWeight: "800",
  },
  linhaTopoMed: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  linkDropdown: { fontSize: 13, fontWeight: "700", color: "#E27B1D" },
  seletorDropdown: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoSeletor: { fontSize: 14, color: "#333", flex: 1, marginRight: 8 },
  listaDropdown: {
    marginTop: 6,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 8,
    padding: 8,
  },
  inputBuscaMed: {
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: "#222",
    marginBottom: 8,
  },
  textoSecundarioMed: { fontSize: 13, color: "#666", padding: 8 },
  itemDropdown: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F2F2",
  },
  nomeMedItem: { fontSize: 14, fontWeight: "700", color: "#222" },
  detalheMedItem: { fontSize: 12, color: "#666", marginTop: 2 },
  botaoNovoMedLista: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#E27B1D",
  },
  textoNovoMedLista: { color: "#E27B1D", fontWeight: "700", fontSize: 13 },
  boxConfigMed: {
    marginTop: 10,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 8,
    padding: 14,
  },
  nomeMedAtivo: { fontSize: 16, fontWeight: "bold", color: "#E27B1D" },
  linhaUnidades: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipUnidade: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
    backgroundColor: "#FFF",
  },
  chipUnidadeAtivo: { backgroundColor: "#FFF3E6", borderColor: "#E27B1D" },
  textoChipUnidade: { fontSize: 13, color: "#555", fontWeight: "600" },
  textoChipUnidadeAtivo: { color: "#E27B1D", fontWeight: "700" },
  botaoAddMed: {
    marginTop: 14,
    backgroundColor: "#2C3E50",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  textoAddMed: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  pillMed: {
    marginTop: 10,
    backgroundColor: "#FFF3E6",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoPillMed: { fontSize: 13, color: "#222", flex: 1, marginRight: 8 },
  acaoRemover: { fontSize: 13, fontWeight: "700", color: "#C0392B" },
  botaoSalvar: {
    backgroundColor: "#E27B1D",
    padding: 15,
    borderRadius: 9,
    alignItems: "center",
    marginTop: 24,
  },
  textoBotaoSalvar: { color: "#FFF", fontWeight: "bold", fontSize: 15 },
  botaoDesabilitado: { opacity: 0.6 },
  fundoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalBox: {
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
    marginBottom: 10,
  },
  mensagemModal: { fontSize: 14, color: "#444", lineHeight: 20 },
  botaoCancelarModal: { padding: 12, alignItems: "center", marginTop: 8 },
  textoCancelarModal: { color: "#777", fontWeight: "600" },
});