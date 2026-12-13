import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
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
  dose: string;
  unidade: "mg" | "mcg" | "g" | "mL" | "UI";
  via: string;
  administradoEm: string;
};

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

  const [medicamentosAdministrados, setMedicamentosAdministrados] =
    useState("");
  const [procedimentos, setProcedimentos] = useState("");
  const [destino, setDestino] = useState("");

  async function carregarCatalogoMedicamentos() {
    if (!token || modoOffline) return;

    try {
      setCarregandoMedicamentos(true);
      const dados = await buscarMedicamentos(token);
      const lista = Array.isArray(dados) ? dados : [];
      lista.sort((a, b) => a.nome.localeCompare(b.nome));
      setCatalogoMedicamentos(lista);
    } catch (erro) {
      console.warn("Não foi possível carregar medicamentos do catálogo:", erro);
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
      Alert.alert("Erro", "Não foi possível carregar o prontuário.");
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
          item.dose.trim() ? `${item.dose.trim()} ${item.unidade}` : null,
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

  function adicionarMedicamentoAoAtendimento() {
    if (!medicamentoAtivo) return;

    const valorDose = parseDecimalSeguro(doseAdmin);
    if (!valorDose || valorDose <= 0) {
      Alert.alert(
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
          style={[
            styles.input,
            multiline && styles.inputMultiline,
          ]}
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
      Alert.alert("Atenção", "Informe a queixa principal.");
      return;
    }

    if (!triagemClassificacao) {
      Alert.alert("Atenção", "Selecione a classificação de risco.");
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
        medicamentosSelecionados.map((m) => ({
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
          console.warn(
            "Falha ao enviar atendimento/prontuário para a API. Salvando no SQLite para sincronização posterior:",
            erroApi
          );
        }
      }

      await salvarProntuario(prontuarioAtual, prontuarioSincronizado ? 1 : 0);
      await salvarAtendimentoLocal(
        novoAtendimento,
        atendimentoSincronizado ? 1 : 0
      );

      Alert.alert(
        "Atendimento salvo",
        atendimentoSincronizado
          ? "Atendimento e prontuário salvos no PostgreSQL (via API) e no SQLite local."
          : modoOffline
          ? "Modo Offline: atendimento salvo no SQLite local e aguardando sincronização com o banco."
          : "API indisponível ou houve validação no servidor: atendimento salvo no SQLite local para sincronizar depois."
      );

      aoVoltar();
    } catch (erro) {
      console.error("Erro ao salvar atendimento:", erro);

      Alert.alert(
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
        <Text style={styles.textoCarregando}>
          Carregando prontuário...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>MedicalField</Text>
          <Text style={styles.subtitulo}>
            Registro de atendimento • {modoOffline ? "OFFLINE" : "ONLINE"}
          </Text>
        </View>

        <TouchableOpacity onPress={aoVoltar}>
          <Text style={styles.voltar}>Voltar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.conteudo}
        contentContainerStyle={styles.conteudoInterno}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.boasVindas}>
          Atendimento de emergência
        </Text>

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
            <Text style={styles.label}>Selecionar medicamento do banco</Text>
            <TouchableOpacity
              onPress={() => {
                if (!catalogoMedicamentos.length && !modoOffline) {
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
              if (!catalogoMedicamentos.length && !modoOffline) {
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
                : "Selecione um medicamento cadastrado..."}
            </Text>
            <Text style={styles.setaDropdown}>{dropdownAberto ? "▲" : "▼"}</Text>
          </TouchableOpacity>

          {dropdownAberto && (
            <View style={styles.caixaDropdown}>
              <TextInput
                style={styles.inputBusca}
                placeholder="Buscar por nome, princípio ativo ou apresentação..."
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
              ) : medicamentosFiltrados.length === 0 ? (
                <View style={styles.estadoLista}>
                  <Text style={styles.textoSecundarioLista}>
                    Nenhum medicamento encontrado no banco.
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
                </ScrollView>
              )}
            </View>
          )}

          {medicamentoAtivo && (
            <View style={styles.painelDoseVia}>
              <Text style={styles.tituloPainelDose}>
                Adicionar: {medicamentoAtivo.nome}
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
                    {item.nome} • {item.dose} {item.unidade}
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
            <Text style={styles.textoBotaoSalvar}>
              Salvar atendimento
            </Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    padding: 28,
  },
  carregando: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
  },
  textoCarregando: {
    marginTop: 14,
    color: "#4B5563",
    fontSize: 17,
    textAlign: "center",
  },
  topo: {
    alignItems: "center",
    marginBottom: 28,
    gap: 14,
  },
  titulo: {
    fontSize: 34,
    fontWeight: "800",
    color: "#E27B1D",
    textAlign: "center",
  },
  subtitulo: {
    fontSize: 17,
    color: "#4B5563",
    marginTop: 6,
    textAlign: "center",
  },
  voltar: {
    color: "#E27B1D",
    fontWeight: "700",
    fontSize: 16,
    borderWidth: 1.5,
    borderColor: "#E27B1D",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 26,
    overflow: "hidden",
    textAlign: "center",
  },
  conteudo: {
    flex: 1,
  },
  conteudoInterno: {
    paddingBottom: 50,
    maxWidth: 900,
    width: "100%",
    alignSelf: "center",
  },
  boasVindas: {
    fontSize: 27,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 22,
    textAlign: "center",
  },
  cardPaciente: {
    backgroundColor: "#FFF",
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#F0C9A0",
    marginBottom: 28,
    alignItems: "center",
  },
  tituloCard: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 8,
    textTransform: "uppercase",
    textAlign: "center",
  },
  nomePaciente: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  detalhesPaciente: {
    fontSize: 16,
    color: "#4B5563",
    marginTop: 8,
    textAlign: "center",
  },
  tituloSecao: {
    fontSize: 23,
    fontWeight: "800",
    color: "#111827",
    marginTop: 30,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: "#F0C9A0",
    textAlign: "center",
  },
  campo: {
    marginBottom: 18,
  },
  label: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  linhaRotuloBotao: {
    alignItems: "center",
    marginBottom: 6,
    gap: 4,
  },
  linkAcao: {
    color: "#C2610C",
    fontWeight: "700",
    fontSize: 15,
    textAlign: "center",
  },
  seletorDropdownTrigger: {
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textoSeletor: {
    fontSize: 16,
    color: "#1F2937",
    flex: 1,
    marginRight: 8,
    textAlign: "center",
  },
  setaDropdown: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 14,
  },
  caixaDropdown: {
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    marginTop: 8,
    padding: 12,
  },
  inputBusca: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 13,
    fontSize: 16,
    color: "#111827",
    marginBottom: 10,
  },
  listaDropdown: {
    maxHeight: 240,
  },
  itemDropdown: {
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
    alignItems: "center",
  },
  nomeItemDropdown: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  detalheItemDropdown: {
    fontSize: 14,
    color: "#4B5563",
    marginTop: 3,
    textAlign: "center",
  },
  estadoLista: {
    padding: 18,
    alignItems: "center",
    gap: 8,
  },
  textoSecundarioLista: {
    fontSize: 15,
    color: "#4B5563",
    textAlign: "center",
  },
  painelDoseVia: {
    backgroundColor: "#FFF8F2",
    borderWidth: 1.5,
    borderColor: "#F0C9A0",
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
    gap: 12,
  },
  tituloPainelDose: {
    fontSize: 17,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  linhaBotoesPainel: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  botaoInserirMed: {
    backgroundColor: "#E27B1D",
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
  },
  textoBotaoInserirMed: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 15,
  },
  botaoLimparMed: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  chipsContainer: {
    marginTop: 10,
    gap: 8,
  },
  chipItem: {
    backgroundColor: "#FFE8D1",
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chipTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
    marginRight: 8,
    textAlign: "center",
  },
  chipRemover: {
    fontSize: 14,
    fontWeight: "700",
    color: "#C0392B",
  },
  input: {
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 16,
    fontSize: 17,
    color: "#111827",
  },
  inputMultiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  opcoes: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
  opcao: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 10,
  },
  opcaoSelecionada: {
    backgroundColor: "#FFE8D1",
    borderColor: "#E27B1D",
  },
  textoOpcao: {
    color: "#374151",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  textoOpcaoSelecionada: {
    color: "#C2610C",
    fontWeight: "800",
  },
  botaoSalvar: {
    backgroundColor: "#E27B1D",
    paddingVertical: 19,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 34,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  textoBotaoSalvar: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 18,
  },
  botaoCancelar: {
    padding: 17,
    alignItems: "center",
    marginTop: 8,
  },
  textoCancelar: {
    color: "#4B5563",
    fontWeight: "700",
    fontSize: 16,
    textAlign: "center",
  },
});