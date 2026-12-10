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
} from "../../database";

type Props = {
  profissional: Profissional;
  token: string;
  paciente: PessoaLocal;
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

  const [prontuario, setProntuario] =
    useState<ProntuarioLocal | null>(null);

  const [tipoSanguineo, setTipoSanguineo] = useState("");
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

  const [triagemProtocolo, setTriagemProtocolo] = useState("MANCHESTER");
  const [triagemClassificacao, setTriagemClassificacao] = useState("");

  const [catalogoMedicamentos, setCatalogoMedicamentos] = useState<Medicamento[]>([]);
  const [carregandoMedicamentos, setCarregandoMedicamentos] = useState(false);
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [buscaMedicamento, setBuscaMedicamento] = useState("");
  const [medicamentoAtivo, setMedicamentoAtivo] = useState<Medicamento | null>(null);
  const [doseAdmin, setDoseAdmin] = useState("");
  const [unidadeAdmin, setUnidadeAdmin] =
    useState<"mg" | "mcg" | "g" | "mL" | "UI">("mg");
  const [viaAdmin, setViaAdmin] = useState("");
  const [medicamentosSelecionados, setMedicamentosSelecionados] = useState<
    MedicamentoAdministradoItem[]
  >([]);

  // Cadastro rápido de medicamento não encontrado (padrão)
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
      const locais = await buscarMedicamentosLocais();
      let combinados: Medicamento[] = locais.map((m) => ({
        id: m.id,
        nome: m.nome,
        principioAtivo: m.principioAtivo ?? null,
        apresentacao: m.apresentacao ?? m.miligramagem ?? null,
        doseMaximaDiaMg: null,
        contraindicacoes: null,
      }));

      if (token && !modoOffline) {
        try {
          const dados = await buscarMedicamentos(token);
          if (Array.isArray(dados)) {
            const mapa = new Map<number, Medicamento>();
            for (const item of dados) mapa.set(item.id, item);
            for (const item of combinados) {
              if (!mapa.has(item.id)) mapa.set(item.id, item);
            }
            combinados = Array.from(mapa.values());
          }
        } catch (erroApi) {
          console.warn("Não foi possível carregar medicamentos da API:", erroApi);
        }
      }

      combinados.sort((a, b) => a.nome.localeCompare(b.nome));
      setCatalogoMedicamentos(combinados);
    } finally {
      setCarregandoMedicamentos(false);
    }
  }

  async function carregarProntuario() {
    try {
      setCarregando(true);

      const resultado = await buscarProntuarioPorPessoa(paciente.id);

      if (resultado) {
        setProntuario(resultado);
        setTipoSanguineo(resultado.tipoSanguineo || "");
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
    carregarProntuario();
    carregarCatalogoMedicamentos();
  }, [paciente.id, token, modoOffline]);

  function montarResumoMedicamentos(lista: MedicamentoAdministradoItem[]): string {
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
      mostrarAviso("alerta", "Atenção", "Informe a miligramagem do medicamento.");
      return;
    }

    const idGerado = -Math.floor(Date.now() % 1000000000);
    const nomeLimpo = novoMedNome.trim();
    const mgLimpa = novoMedMiligramagem.trim();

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
    setMedicamentoAtivo(novoCatalogoItem);
    setNovoMedNome("");
    setNovoMedMiligramagem("");
    setModalNovoMedAberto(false);
    setDropdownAberto(false);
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

    const viaLimpa = viaAdmin.replace(/[^A-Za-zÀ-ÿ ]/g, "").trim().slice(0, 30);

    const novoItem: MedicamentoAdministradoItem = {
      id: Crypto.randomUUID(),
      medicamentoId: medicamentoAtivo.id,
      nome: medicamentoAtivo.nome,
      miligramagem: medicamentoAtivo.apresentacao ?? null,
      dose: String(valorDose),
      unidade: unidadeAdmin,
      via: viaLimpa,
      administradoEm: new Date().toISOString(),
    };

    const atualizada = [...medicamentosSelecionados, novoItem];
    setMedicamentosSelecionados(atualizada);
    setMedicamentosAdministrados(montarResumoMedicamentos(atualizada));

    setMedicamentoAtivo(null);
    setDoseAdmin("");
    setViaAdmin("");
    setBuscaMedicamento("");
  }

  function removerMedicamentoAdministrado(idItem: string) {
    const atualizada = medicamentosSelecionados.filter((item) => item.id !== idItem);
    setMedicamentosSelecionados(atualizada);
    setMedicamentosAdministrados(montarResumoMedicamentos(atualizada));
  }

  const medicamentosFiltrados = catalogoMedicamentos.filter((item) => {
    const termo = normalizarTexto(buscaMedicamento);
    if (!termo) return true;

    return (
      normalizarTexto(item.nome ?? "").includes(termo) ||
      normalizarTexto(item.principioAtivo ?? "").includes(termo) ||
      normalizarTexto(item.apresentacao ?? "").includes(termo)
    );
  });

  function campo(
    titulo: string,
    valor: string,
    alterar: (texto: string) => void,
    placeholder: string,
    multiline = false
  ) {
    return (
      <View style={styles.campo}>
        <Text style={styles.label}>{titulo}</Text>

        <TextInput
          style={[styles.input, multiline && styles.inputMultiline]}
          value={valor}
          onChangeText={alterar}
          placeholder={placeholder}
          placeholderTextColor="#999"
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
        />
      </View>
    );
  }

  function opcoes(
    titulo: string,
    valores: string[],
    selecionado: string,
    alterar: (valor: string) => void
  ) {
    return (
      <View style={styles.campo}>
        <Text style={styles.label}>{titulo}</Text>

        <View style={styles.opcoes}>
          {valores.map((valor) => (
            <TouchableOpacity
              key={valor}
              style={[
                styles.opcao,
                selecionado === valor && styles.opcaoSelecionada,
              ]}
              onPress={() => alterar(valor)}
            >
              <Text
                style={[
                  styles.textoOpcao,
                  selecionado === valor && styles.textoOpcaoSelecionada,
                ]}
              >
                {valor}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }

  async function finalizarAtendimento() {
    if (!queixaPrincipal.trim()) {
      mostrarAviso("alerta", "Atenção", "Informe a queixa principal.");
      return;
    }

    if (!triagemClassificacao) {
      mostrarAviso("alerta", "Atenção", "Selecione a classificação de risco.");
      return;
    }

    try {
      setSalvando(true);

      const agora = new Date().toISOString();

      const usoContinuoParaSalvar =
        prontuario?.usoContinuo &&
        usoContinuo === formatarUsoContinuoParaExibicao(prontuario.usoContinuo)
          ? prontuario.usoContinuo ?? null
          : usoContinuo || null;

      const prontuarioAtual: ProntuarioLocal = {
        id: prontuario?.id || Crypto.randomUUID(),
        pessoaId: paciente.id,
        tipoSanguineo: normalizarTipoSanguineo(tipoSanguineo),
        alergias: alergias || null,
        condicoesCronicas: condicoesCronicas || null,
        usoContinuo: usoContinuoParaSalvar,
        observacoes: observacoes || null,
        atualizadoEm: agora,
      };

      const textoMedicamentosFinal =
        medicamentosAdministrados.trim() ||
        montarResumoMedicamentos(medicamentosSelecionados);

      const { sistolica, diastolica } = dividirPressao(pressaoArterial);
      const fc = parseInteiroSeguro(frequenciaCardiaca);
      const fr = parseInteiroSeguro(frequenciaRespiratoria);
      const spo2 = parseInteiroSeguro(saturacao);
      const temp = parseDecimalSeguro(temperatura);
      const glic = parseInteiroSeguro(glicemia);

      const gOcular = parseInteiroSeguro(glasgowOcular);
      const gVerbal = parseInteiroSeguro(glasgowVerbal);
      const gMotora = parseInteiroSeguro(glasgowMotora);

      const somaGlasgow =
        gOcular !== null || gVerbal !== null || gMotora !== null
          ? (gOcular ?? 0) + (gVerbal ?? 0) + (gMotora ?? 0)
          : null;

      const medicamentosDto: MedicamentoAdministradoPayload[] =
        medicamentosSelecionados
          .filter((m) => m.medicamentoId > 0)
          .map((m) => ({
            medicamentoId: m.medicamentoId,
            dose: Number(m.dose),
            unidade: m.unidade,
            via: m.via || null,
            administradoEm: m.administradoEm,
          }));

      const dadosAtendimento = {
        profissionalId: profissional.id,
        dataHora: agora,
        localDescricao: localDescricao || null,
        queixaPrincipal,
        sinaisVitais: {
          pressaoArterial,
          frequenciaCardiaca,
          frequenciaRespiratoria,
          saturacao,
          temperatura,
          glicemia,
        },
        pressaoSistolica: sistolica,
        pressaoDiastolica: diastolica,
        freqCardiaca: fc,
        freqRespiratoria: fr,
        saturacaoO2: spo2,
        temperatura: temp,
        glicemia: glic,
        glasgow: somaGlasgow,
        glasgowOcular: gOcular,
        glasgowVerbal: gVerbal,
        glasgowMotora: gMotora,
        triagemProtocolo,
        triagemClassificacao,
        medicamentos: medicamentosDto,
        medicamentosAdministrados: textoMedicamentosFinal,
        procedimentos,
        destino,
        atualizadoEm: agora,
      };

      const novoAtendimento: AtendimentoLocal = {
        id: Crypto.randomUUID(),
        prontuarioId: prontuarioAtual.id,
        dados: dadosAtendimento,
      };

      let prontuarioSincronizado = false;
      let atendimentoSincronizado = false;
      let motivoFalhaApi = "";

      if (!modoOffline) {
        try {
          const payloadProntuario = {
            id: prontuarioAtual.id,
            pessoaId: prontuarioAtual.pessoaId,
            tipoSanguineo: prontuarioAtual.tipoSanguineo ?? null,
            alergias: prontuarioAtual.alergias ?? null,
            condicoesCronicas: prontuarioAtual.condicoesCronicas ?? null,
            usoContinuo: prontuarioAtual.usoContinuo ?? null,
            observacoes: prontuarioAtual.observacoes ?? null,
            atualizadoEm: agora,
          };

          if (prontuario) {
            try {
              await atualizarProntuario(token, prontuarioAtual.id, payloadProntuario);
            } catch {
              await criarProntuario(token, payloadProntuario);
            }
          } else {
            await criarProntuario(token, payloadProntuario);
          }
          prontuarioSincronizado = true;

          await criarAtendimento(token, {
            id: novoAtendimento.id,
            prontuarioId: prontuarioAtual.id,
            dataHora: agora,
            localDescricao: localDescricao || null,
            queixaPrincipal,
            pressaoSistolica: sistolica,
            pressaoDiastolica: diastolica,
            freqCardiaca: fc,
            freqRespiratoria: fr,
            saturacaoO2: spo2,
            temperatura: temp,
            glicemia: glic,
            glasgowOcular: gOcular,
            glasgowVerbal: gVerbal,
            glasgowMotora: gMotora,
            triagemProtocolo,
            triagemClassificacao,
            medicamentos: medicamentosDto,
            procedimentos: procedimentos || null,
            destino: destino || null,
            atualizadoEm: agora,
          });
          atendimentoSincronizado = true;
        } catch (erroApi) {
          motivoFalhaApi =
            erroApi instanceof Error ? erroApi.message : "Erro na API";
          console.warn(
            "Falha ao enviar atendimento/prontuário para a API. Salvando no SQLite:",
            erroApi
          );
        }
      }

      await salvarProntuario(prontuarioAtual, prontuarioSincronizado ? 1 : 0);
      await salvarAtendimentoLocal(
        novoAtendimento,
        atendimentoSincronizado ? 1 : 0
      );

      mostrarAviso(
        atendimentoSincronizado ? "sucesso" : "alerta",
        atendimentoSincronizado
          ? "Atendimento cadastrado e enviado"
          : "Dado cadastrado mas não enviado",
        atendimentoSincronizado
          ? "Atendimento e prontuário salvos no SQLite e enviados ao servidor."
          : modoOffline
          ? "Atendimento salvo no SQLite local, mas NÃO enviado ao servidor (Modo Offline ativo)."
          : `Atendimento salvo no SQLite local, mas NÃO enviado ao servidor (${motivoFalhaApi || "sem conexão com a API"}).`,
        aoVoltar
      );
    } catch (erro) {
      console.error("Erro ao salvar atendimento:", erro);
      mostrarAviso(
        "erro",
        "Erro",
        "Não foi possível salvar o atendimento no dispositivo."
      );
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator size="large" color="#E27B1D" />
        <Text style={styles.textoCarregando}>Carregando prontuário...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>MedicalField</Text>
          <Text style={styles.subtitulo}>Registro de atendimento</Text>
        </View>

        <View style={styles.topoDireita}>
          <View
            style={[
              styles.pillStatus,
              modoOffline ? styles.pillOffline : styles.pillOnline,
            ]}
          >
            <View
              style={[
                styles.pontoStatus,
                modoOffline ? styles.pontoOffline : styles.pontoOnline,
              ]}
            />
            <Text
              style={[
                styles.textoPillStatus,
                modoOffline ? styles.textoPillOffline : styles.textoPillOnline,
              ]}
            >
              {modoOffline ? "OFFLINE • NÃO ENVIADO" : "ONLINE"}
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.boasVindas}>Atendimento de emergência</Text>

        <View
          style={[
            styles.cardStatusVisual,
            modoOffline ? styles.cardStatusOffline : styles.cardStatusOnline,
          ]}
        >
          <View style={styles.cardStatusLinha}>
            <Text style={styles.iconeStatus}>
              {modoOffline ? "📡✕" : "☁✓"}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.tituloStatusVisual}>
                {modoOffline
                  ? "Modo Offline — Registro local pendente de envio"
                  : "Modo Online — Sincronização ativa com o servidor"}
              </Text>
              <Text style={styles.descricaoStatusVisual}>
                {modoOffline
                  ? "Ao salvar, o registro ficará armazenado no dispositivo e não será enviado até você voltar para Online."
                  : "O registro será salvo localmente e enviado para o servidor assim que concluído."}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.cardPaciente}>
          <Text style={styles.tituloCard}>Paciente</Text>
          <Text style={styles.nomePaciente}>{paciente.nome}</Text>
          <Text style={styles.detalhesPaciente}>
            CPF: {paciente.cpf || "Não informado"}
          </Text>
          <Text style={styles.detalhesPaciente}>
            Profissional: {profissional.nome}
          </Text>
        </View>

        <Text style={styles.tituloSecao}>Prontuário médico</Text>

        {campo(
          "Tipo sanguíneo",
          tipoSanguineo,
          setTipoSanguineo,
          "Ex.: O+, A-, AB+"
        )}
        {campo("Alergias", alergias, setAlergias, "Informe as alergias", true)}
        {campo(
          "Condições crônicas",
          condicoesCronicas,
          setCondicoesCronicas,
          "Informe as condições",
          true
        )}
        {campo(
          "Medicamentos de uso contínuo",
          usoContinuo,
          setUsoContinuo,
          "Informe os medicamentos",
          true
        )}
        {campo(
          "Observações do prontuário",
          observacoes,
          setObservacoes,
          "Outras informações importantes",
          true
        )}

        <Text style={styles.tituloSecao}>Dados do atendimento</Text>

        {campo(
          "Local / ocorrência",
          localDescricao,
          setLocalDescricao,
          "Ex.: BR-386 km 340"
        )}

        {campo(
          "Queixa principal *",
          queixaPrincipal,
          setQueixaPrincipal,
          "Descreva o motivo do atendimento",
          true
        )}

        <Text style={styles.tituloSecao}>Sinais vitais</Text>

        {campo(
          "Pressão arterial",
          pressaoArterial,
          setPressaoArterial,
          "Ex.: 120/80"
        )}
        {campo(
          "Frequência cardíaca",
          frequenciaCardiaca,
          setFrequenciaCardiaca,
          "Ex.: 88"
        )}
        {campo(
          "Frequência respiratória",
          frequenciaRespiratoria,
          setFrequenciaRespiratoria,
          "Ex.: 18"
        )}
        {campo(
          "Saturação de oxigênio",
          saturacao,
          setSaturacao,
          "Ex.: 98"
        )}
        {campo(
          "Temperatura (°C)",
          temperatura,
          setTemperatura,
          "Ex.: 36.5"
        )}
        {campo(
          "Glicemia (mg/dL)",
          glicemia,
          setGlicemia,
          "Ex.: 100"
        )}

        <Text style={styles.tituloSecao}>Avaliação e classificação</Text>

        {campo(
          "Glasgow Ocular (1 a 4)",
          glasgowOcular,
          setGlasgowOcular,
          "Ex.: 4"
        )}
        {campo(
          "Glasgow Verbal (1 a 5)",
          glasgowVerbal,
          setGlasgowVerbal,
          "Ex.: 5"
        )}
        {campo(
          "Glasgow Motora (1 a 6)",
          glasgowMotora,
          setGlasgowMotora,
          "Ex.: 6"
        )}

        {opcoes(
          "Protocolo de triagem",
          ["MANCHESTER", "START"],
          triagemProtocolo,
          setTriagemProtocolo
        )}

        {opcoes(
          "Classificação de risco *",
          ["VERMELHO", "LARANJA", "AMARELO", "VERDE", "AZUL", "PRETO"],
          triagemClassificacao,
          setTriagemClassificacao
        )}

        <Text style={styles.tituloSecao}>Conduta e encaminhamento</Text>

        <View style={styles.campo}>
          <View style={styles.linhaRotuloBotao}>
            <Text style={styles.label}>Selecionar medicamento</Text>
            <TouchableOpacity
              onPress={() => {
                if (!catalogoMedicamentos.length) {
                  carregarCatalogoMedicamentos();
                }
                setDropdownAberto((prev) => !prev);
              }}
            >
              <Text style={styles.linkAcao}>
                {dropdownAberto ? "Fechar lista" : "Abrir dropdown"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.seletorDropdownTrigger}
            onPress={() => {
              if (!catalogoMedicamentos.length) {
                carregarCatalogoMedicamentos();
              }
              setDropdownAberto((prev) => !prev);
            }}
          >
            <Text style={styles.textoSeletor}>
              {medicamentoAtivo
                ? `${medicamentoAtivo.nome}${
                    medicamentoAtivo.apresentacao
                      ? ` (${medicamentoAtivo.apresentacao})`
                      : ""
                  }`
                : "Selecione um medicamento ou cadastre um novo..."}
            </Text>
            <Text style={styles.setaDropdown}>{dropdownAberto ? "▲" : "▼"}</Text>
          </TouchableOpacity>

          {dropdownAberto && (
            <View style={styles.caixaDropdown}>
              <TextInput
                style={styles.inputBusca}
                placeholder="Buscar por nome, princípio ativo ou miligramagem..."
                placeholderTextColor="#999"
                value={buscaMedicamento}
                onChangeText={setBuscaMedicamento}
              />

              {carregandoMedicamentos ? (
                <View style={styles.estadoLista}>
                  <ActivityIndicator color="#E27B1D" />
                  <Text style={styles.textoSecundarioLista}>
                    Carregando medicamentos...
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.listaDropdown}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {medicamentosFiltrados.map((med) => (
                    <TouchableOpacity
                      key={med.id}
                      style={styles.itemDropdown}
                      onPress={() => escolherMedicamentoDoDropdown(med)}
                    >
                      <Text style={styles.nomeItemDropdown}>{med.nome}</Text>
                      {(med.principioAtivo || med.apresentacao) && (
                        <Text style={styles.detalheItemDropdown}>
                          {[med.principioAtivo, med.apresentacao]
                            .filter(Boolean)
                            .join(" • ")}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}

                  <TouchableOpacity
                    style={styles.itemNaoEncontrado}
                    onPress={() => {
                      setNovoMedNome(buscaMedicamento.trim());
                      setNovoMedMiligramagem("");
                      setModalNovoMedAberto(true);
                    }}
                  >
                    <Text style={styles.textoNaoEncontrado}>
                      + Medicamento não encontrado? Digite aqui
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              )}
            </View>
          )}

          {medicamentoAtivo && (
            <View style={styles.painelDoseVia}>
              <Text style={styles.tituloPainelDose}>
                Adicionar: {medicamentoAtivo.nome}
                {medicamentoAtivo.apresentacao
                  ? ` (${medicamentoAtivo.apresentacao})`
                  : ""}
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Dose numérica (ex.: 500)"
                placeholderTextColor="#999"
                keyboardType="decimal-pad"
                value={doseAdmin}
                onChangeText={setDoseAdmin}
              />

              <View style={styles.opcoes}>
                {(["mg", "mcg", "g", "mL", "UI"] as const).map((un) => (
                  <TouchableOpacity
                    key={un}
                    style={[
                      styles.opcao,
                      unidadeAdmin === un && styles.opcaoSelecionada,
                    ]}
                    onPress={() => setUnidadeAdmin(un)}
                  >
                    <Text
                      style={[
                        styles.textoOpcao,
                        unidadeAdmin === un && styles.textoOpcaoSelecionada,
                      ]}
                    >
                      {un}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.input}
                placeholder="Via (ex.: EV, VO, IM)"
                placeholderTextColor="#999"
                value={viaAdmin}
                onChangeText={setViaAdmin}
              />

              <View style={styles.linhaBotoesPainel}>
                <TouchableOpacity
                  style={styles.botaoInserirMed}
                  onPress={adicionarMedicamentoAoAtendimento}
                >
                  <Text style={styles.textoBotaoInserirMed}>
                    + Inserir na conduta
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.botaoLimparMed}
                  onPress={() => setMedicamentoAtivo(null)}
                >
                  <Text style={styles.textoCancelar}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {medicamentosSelecionados.length > 0 && (
            <View style={styles.chipsContainer}>
              {medicamentosSelecionados.map((item) => (
                <View key={item.id} style={styles.chipItem}>
                  <Text style={styles.chipTexto}>
                    {item.nome}
                    {item.miligramagem ? ` (${item.miligramagem})` : ""} •{" "}
                    {item.dose} {item.unidade}
                    {item.via ? ` • ${item.via}` : ""}
                  </Text>
                  <TouchableOpacity
                    onPress={() => removerMedicamentoAdministrado(item.id)}
                  >
                    <Text style={styles.chipRemover}>Remover</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {campo(
          "Medicamentos administrados",
          medicamentosAdministrados,
          setMedicamentosAdministrados,
          "Resumo dos medicamentos administrados",
          true
        )}

        {campo(
          "Procedimentos realizados",
          procedimentos,
          setProcedimentos,
          "Descreva os procedimentos",
          true
        )}

        {campo(
          "Destino do paciente",
          destino,
          setDestino,
          "Ex.: Hospital, UBS..."
        )}

        <TouchableOpacity
          style={[
            styles.botaoSalvar,
            salvando && styles.botaoDesabilitado,
          ]}
          onPress={finalizarAtendimento}
          disabled={salvando}
        >
          {salvando ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.textoBotaoSalvar}>Salvar atendimento</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.botaoCancelar}
          onPress={aoVoltar}
          disabled={salvando}
        >
          <Text style={styles.textoCancelar}>Cancelar</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal padrão para cadastrar medicamento + miligramagem */}
      <Modal
        visible={modalNovoMedAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalNovoMedAberto(false)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitulo}>
              Medicamento não encontrado
            </Text>
            <Text style={styles.modalSubtitulo}>
              Informe o nome e a miligramagem para adicionar ao uso no atendimento.
            </Text>

            <Text style={styles.label}>Nome do medicamento *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Dipirona"
              placeholderTextColor="#999"
              value={novoMedNome}
              onChangeText={setNovoMedNome}
            />

            <Text style={styles.label}>Miligramagem *</Text>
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
              <Text style={styles.textoBotaoSalvar}>
                Salvar medicamento
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelar}
              onPress={() => setModalNovoMedAberto(false)}
            >
              <Text style={styles.textoCancelar}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal central de aviso */}
      {avisoModal && (
        <View style={styles.modalFundo}>
          <View style={styles.modalBox}>
            <View
              style={[
                styles.faixaAviso,
                avisoModal.tipo === "sucesso"
                  ? styles.faixaSucesso
                  : avisoModal.tipo === "alerta"
                  ? styles.faixaAlerta
                  : styles.faixaErro,
              ]}
            />
            <Text style={styles.modalTitulo}>{avisoModal.titulo}</Text>
            <Text style={styles.modalMensagem}>{avisoModal.mensagem}</Text>
            <TouchableOpacity
              style={styles.botaoSalvar}
              onPress={() => {
                const callback = avisoModal.aoFechar;
                setAvisoModal(null);
                if (callback) callback();
              }}
            >
              <Text style={styles.textoBotaoSalvar}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    padding: 25,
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
    gap: 10,
  },
  topoDireita: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  titulo: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#E27B1D",
  },
  subtitulo: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  pillStatus: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  pillOffline: {
    backgroundColor: "#FFF3E6",
    borderColor: "#E27B1D",
  },
  pillOnline: {
    backgroundColor: "#EAF7EE",
    borderColor: "#1E8449",
  },
  pontoStatus: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pontoOffline: {
    backgroundColor: "#D35400",
  },
  pontoOnline: {
    backgroundColor: "#1E8449",
  },
  textoPillStatus: {
    fontSize: 12,
    fontWeight: "800",
  },
  textoPillOffline: {
    color: "#B45309",
  },
  textoPillOnline: {
    color: "#1E8449",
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
    paddingBottom: 40,
    maxWidth: 850,
    width: "100%",
    alignSelf: "center",
  },
  boasVindas: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 14,
  },
  cardStatusVisual: {
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    borderWidth: 1.5,
  },
  cardStatusOffline: {
    backgroundColor: "#FFF7ED",
    borderColor: "#EA580C",
  },
  cardStatusOnline: {
    backgroundColor: "#F0FDF4",
    borderColor: "#16A34A",
  },
  cardStatusLinha: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  iconeStatus: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 1,
  },
  tituloStatusVisual: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1F2937",
  },
  descricaoStatusVisual: {
    fontSize: 13,
    color: "#4B5563",
    marginTop: 4,
    lineHeight: 19,
  },
  cardPaciente: {
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 10,
    borderLeftWidth: 5,
    borderLeftColor: "#E27B1D",
    marginBottom: 25,
  },
  tituloCard: {
    fontSize: 14,
    color: "#777",
    marginBottom: 8,
  },
  nomePaciente: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
  },
  detalhesPaciente: {
    fontSize: 14,
    color: "#666",
    marginTop: 6,
  },
  tituloSecao: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginTop: 25,
    marginBottom: 12,
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  campo: {
    marginBottom: 13,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 7,
  },
  linhaRotuloBotao: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  linkAcao: {
    color: "#E27B1D",
    fontWeight: "600",
    fontSize: 13,
  },
  seletorDropdownTrigger: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoSeletor: {
    fontSize: 14,
    color: "#333",
    flex: 1,
    marginRight: 8,
  },
  setaDropdown: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 12,
  },
  caixaDropdown: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    marginTop: 6,
    padding: 10,
  },
  inputBusca: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#E2E2E2",
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    color: "#222",
    marginBottom: 8,
  },
  listaDropdown: {
    maxHeight: 220,
  },
  itemDropdown: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  nomeItemDropdown: {
    fontSize: 14,
    fontWeight: "600",
    color: "#222",
  },
  detalheItemDropdown: {
    fontSize: 12,
    color: "#777",
    marginTop: 2,
  },
  itemNaoEncontrado: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: "#FFF7ED",
    borderRadius: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#FDBA74",
  },
  textoNaoEncontrado: {
    fontSize: 13,
    fontWeight: "700",
    color: "#C2410C",
  },
  estadoLista: {
    padding: 14,
    alignItems: "center",
    gap: 6,
  },
  textoSecundarioLista: {
    fontSize: 13,
    color: "#777",
  },
  painelDoseVia: {
    backgroundColor: "#FFF8F2",
    borderWidth: 1,
    borderColor: "#F5DFC9",
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  tituloPainelDose: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#333",
  },
  linhaBotoesPainel: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  botaoInserirMed: {
    backgroundColor: "#E27B1D",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    flex: 1,
    alignItems: "center",
  },
  textoBotaoInserirMed: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 13,
  },
  botaoLimparMed: {
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  chipsContainer: {
    marginTop: 8,
    gap: 6,
  },
  chipItem: {
    backgroundColor: "#FFF0E3",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chipTexto: {
    fontSize: 13,
    color: "#333",
    flex: 1,
    marginRight: 8,
  },
  chipRemover: {
    fontSize: 12,
    fontWeight: "600",
    color: "#C0392B",
  },
  input: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 13,
    fontSize: 14,
    color: "#222",
  },
  inputMultiline: {
    minHeight: 85,
    textAlignVertical: "top",
  },
  opcoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  opcao: {
    paddingVertical: 11,
    paddingHorizontal: 15,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
  },
  opcaoSelecionada: {
    backgroundColor: "#FFF0E3",
    borderColor: "#E27B1D",
  },
  textoOpcao: {
    color: "#555",
    fontSize: 13,
  },
  textoOpcaoSelecionada: {
    color: "#E27B1D",
    fontWeight: "bold",
  },
  botaoSalvar: {
    backgroundColor: "#E27B1D",
    padding: 16,
    borderRadius: 9,
    alignItems: "center",
    marginTop: 24,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  textoBotaoSalvar: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  botaoCancelar: {
    padding: 15,
    alignItems: "center",
    marginTop: 5,
  },
  textoCancelar: {
    color: "#777",
    fontWeight: "600",
  },
  modalFundo: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    elevation: 30,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalBox: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 24,
    overflow: "hidden",
  },
  faixaAviso: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
  faixaSucesso: {
    backgroundColor: "#1E8449",
  },
  faixaAlerta: {
    backgroundColor: "#E27B1D",
  },
  faixaErro: {
    backgroundColor: "#C0392B",
  },
  modalTitulo: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 8,
  },
  modalSubtitulo: {
    fontSize: 13,
    color: "#666",
    marginBottom: 14,
  },
  modalMensagem: {
    fontSize: 15,
    color: "#444",
    lineHeight: 22,
    marginBottom: 10,
  },
});