import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import {
  Atendimento,
  Pessoa,
  Prontuario,
  buscarAtendimentos,
  buscarPessoas,
  buscarProntuarios,
} from "../../services/medicalfield_service";

type Props = {
  token: string;
};

function formatarDataHora(iso?: string | null): string {
  if (!iso) return "Não informado";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-PT");
}

function estiloClassificacao(classificacao?: string | null) {
  const c = (classificacao || "").toUpperCase().trim();
  switch (c) {
    case "VERMELHO":
      return { bg: styles.bgVermelho, fg: styles.fgVermelho, label: "VERMELHO" };
    case "LARANJA":
      return { bg: styles.bgLaranja, fg: styles.fgLaranja, label: "LARANJA" };
    case "AMARELO":
      return { bg: styles.bgAmarelo, fg: styles.fgAmarelo, label: "AMARELO" };
    case "VERDE":
      return { bg: styles.bgVerde, fg: styles.fgVerde, label: "VERDE" };
    case "AZUL":
      return { bg: styles.bgAzul, fg: styles.fgAzul, label: "AZUL" };
    default:
      return {
        bg: styles.bgPadrao,
        fg: styles.fgPadrao,
        label: c || "NÃO INFORMADO",
      };
  }
}

export default function AdminAtendimentosScreen({ token }: Props) {
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [selecionado, setSelecionado] = useState<Atendimento | null>(null);

  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const [listaAt, listaPes, listaPr] = await Promise.all([
        buscarAtendimentos(token),
        buscarPessoas(token).catch(() => [] as Pessoa[]),
        buscarProntuarios(token).catch(() => [] as Prontuario[]),
      ]);

      setAtendimentos(Array.isArray(listaAt) ? listaAt : []);
      setPessoas(Array.isArray(listaPes) ? listaPes : []);
      setProntuarios(Array.isArray(listaPr) ? listaPr : []);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os atendimentos."
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, [token]);

  const pessoaPorProntuario = useMemo(() => {
    const mapa = new Map<string, Pessoa>();
    for (const pr of prontuarios) {
      const pes = pessoas.find((p) => p.id === pr.pessoaId);
      if (pes) mapa.set(pr.id, pes);
    }
    return mapa;
  }, [prontuarios, pessoas]);

  const atendimentosFiltrados = useMemo(() => {
    const termo = pesquisa.toLowerCase().trim();
    const ordenados = [...atendimentos].sort((a, b) => {
      const ta = new Date(a.dataHora || 0).getTime();
      const tb = new Date(b.dataHora || 0).getTime();
      return tb - ta;
    });

    if (!termo) return ordenados;

    return ordenados.filter((at) => {
      const pessoa = pessoaPorProntuario.get(at.prontuarioId);
      const nome = pessoa?.nome?.toLowerCase() ?? "";
      const queixa = at.queixaPrincipal?.toLowerCase() ?? "";
      const local = at.localDescricao?.toLowerCase() ?? "";
      const triagem = at.triagemClassificacao?.toLowerCase() ?? "";
      const destino = at.destino?.toLowerCase() ?? "";

      return (
        nome.includes(termo) ||
        queixa.includes(termo) ||
        local.includes(termo) ||
        triagem.includes(termo) ||
        destino.includes(termo)
      );
    });
  }, [atendimentos, pesquisa, pessoaPorProntuario]);

  const pessoaSelecionada = selecionado
    ? pessoaPorProntuario.get(selecionado.prontuarioId)
    : undefined;

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.titulo}>Atendimentos registados</Text>
          <Text style={styles.subtitulo}>
            Acompanhe fichas de atendimento, triagens, sinais vitais e destinos.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons name="clipboard-outline" size={26} color="#1D4ED8" />
          <Text style={styles.contadorTexto}>{atendimentos.length}</Text>
        </View>
      </View>

      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={24} color="#4B5563" />
        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por paciente, queixa, local, classificação ou destino..."
          placeholderTextColor="#6B7280"
          value={pesquisa}
          onChangeText={setPesquisa}
        />
        {pesquisa.length > 0 && (
          <TouchableOpacity onPress={() => setPesquisa("")}>
            <Ionicons name="close-circle" size={24} color="#6B7280" />
          </TouchableOpacity>
        )}
      </View>

      {carregando && (
        <View style={styles.estadoContainer}>
          <ActivityIndicator size="large" color="#1E90FF" />
          <Text style={styles.estadoTexto}>A carregar atendimentos...</Text>
        </View>
      )}

      {!carregando && erro !== "" && (
        <View style={styles.estadoContainer}>
          <Ionicons name="alert-circle-outline" size={44} color="#DC2626" />
          <Text style={styles.erroTexto}>{erro}</Text>
          <TouchableOpacity style={styles.botaoTentar} onPress={carregarDados}>
            <Text style={styles.botaoTentarTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}

      {!carregando && erro === "" && atendimentosFiltrados.length === 0 && (
        <View style={styles.estadoContainer}>
          <Ionicons name="clipboard-outline" size={52} color="#6B7280" />
          <Text style={styles.vazioTitulo}>
            {atendimentos.length === 0
              ? "Nenhum atendimento registado"
              : "Nenhum atendimento encontrado"}
          </Text>
          <Text style={styles.estadoTexto}>
            {atendimentos.length === 0
              ? "Os atendimentos realizados aparecerão aqui."
              : "Tente pesquisar com outro termo."}
          </Text>
        </View>
      )}

      {!carregando && erro === "" && atendimentosFiltrados.length > 0 && (
        <View style={styles.tabelaContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.tabelaScroll}
          >
            <View style={styles.tabelaInterna}>
              <View style={styles.linhaCabecalho}>
                <Text style={[styles.coluna, styles.colPaciente]}>Paciente</Text>
                <Text style={[styles.coluna, styles.colData]}>Data / Hora</Text>
                <Text style={[styles.coluna, styles.colQueixa]}>
                  Queixa Principal
                </Text>
                <Text style={[styles.coluna, styles.colTriagem]}>Risco</Text>
                <Text style={[styles.coluna, styles.colDestino]}>Destino</Text>
                <Text style={[styles.coluna, styles.colAcao]}>Ação</Text>
              </View>

              {atendimentosFiltrados.map((at) => {
                const pessoa = pessoaPorProntuario.get(at.prontuarioId);
                const badge = estiloClassificacao(at.triagemClassificacao);

                return (
                  <View key={at.id} style={styles.linha}>
                    <Text
                      style={[styles.celula, styles.colPaciente, styles.negrito]}
                      numberOfLines={1}
                    >
                      {pessoa?.nome || `Prontuário #${at.prontuarioId}`}
                    </Text>

                    <Text style={[styles.celula, styles.colData]}>
                      {formatarDataHora(at.dataHora)}
                    </Text>

                    <Text
                      style={[styles.celula, styles.colQueixa]}
                      numberOfLines={1}
                    >
                      {at.queixaPrincipal || "Não informada"}
                    </Text>

                    <View style={[styles.colTriagem, styles.centro]}>
                      <View style={[styles.badge, badge.bg]}>
                        <Text style={[styles.badgeTexto, badge.fg]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[styles.celula, styles.colDestino]}
                      numberOfLines={1}
                    >
                      {at.destino || "Não informado"}
                    </Text>

                    <View style={[styles.colAcao, styles.centro]}>
                      <TouchableOpacity
                        style={styles.botaoDetalhes}
                        onPress={() => setSelecionado(at)}
                      >
                        <Ionicons
                          name="eye-outline"
                          size={20}
                          color="#FFFFFF"
                        />
                        <Text style={styles.botaoDetalhesTexto}>Abrir</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}

      <Modal
        visible={selecionado !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelecionado(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View style={styles.modalCabecalhoTexto}>
                <Text style={styles.modalTitulo}>Ficha de atendimento</Text>
                <Text style={styles.modalSubtitulo}>
                  {pessoaSelecionada?.nome ||
                    `Prontuário #${selecionado?.prontuarioId ?? ""}`}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelecionado(null)}>
                <Ionicons name="close" size={30} color="#374151" />
              </TouchableOpacity>
            </View>

            {selecionado && (
              <ScrollView style={styles.modalScroll}>
                <ItemDetalhe
                  label="Data e hora"
                  valor={formatarDataHora(selecionado.dataHora)}
                />
                <ItemDetalhe
                  label="Local da ocorrência"
                  valor={selecionado.localDescricao}
                />
                <ItemDetalhe
                  label="Queixa principal"
                  valor={selecionado.queixaPrincipal}
                />
                <ItemDetalhe
                  label="Protocolo e classificação"
                  valor={`${selecionado.triagemProtocolo || "—"} • ${
                    selecionado.triagemClassificacao || "—"
                  }`}
                />
                <ItemDetalhe
                  label="Pressão arterial"
                  valor={
                    selecionado.pressaoSistolica || selecionado.pressaoDiastolica
                      ? `${selecionado.pressaoSistolica ?? "—"}/${
                          selecionado.pressaoDiastolica ?? "—"
                        } mmHg`
                      : "Não informado"
                  }
                />
                <ItemDetalhe
                  label="Sinais vitais"
                  valor={`FC: ${selecionado.freqCardiaca ?? "—"} bpm • FR: ${
                    selecionado.freqRespiratoria ?? "—"
                  } rpm • SpO2: ${selecionado.saturacaoO2 ?? "—"}% • Temp: ${
                    selecionado.temperatura ?? "—"
                  } °C • Glicemia: ${selecionado.glicemia ?? "—"} mg/dL`}
                />
                <ItemDetalhe
                  label="Escala de Glasgow"
                  valor={`Ocular: ${selecionado.glasgowOcular ?? "—"} • Verbal: ${
                    selecionado.glasgowVerbal ?? "—"
                  } • Motora: ${selecionado.glasgowMotora ?? "—"}`}
                />
                <ItemDetalhe
                  label="Medicamentos administrados"
                  valor={
                    selecionado.medicamentos && selecionado.medicamentos.length > 0
                      ? selecionado.medicamentos
                          .map(
                            (m) =>
                              `Med #${m.medicamentoId} (${m.dose ?? "—"} ${
                                m.unidade ?? ""
                              }${m.via ? ` • ${m.via}` : ""})`
                          )
                          .join(" | ")
                      : "Nenhum informado"
                  }
                />
                <ItemDetalhe
                  label="Procedimentos"
                  valor={selecionado.procedimentos}
                />
                <ItemDetalhe label="Destino" valor={selecionado.destino} />
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.botaoFechar}
              onPress={() => setSelecionado(null)}
            >
              <Text style={styles.botaoFecharTexto}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ItemDetalhe({
  label,
  valor,
}: {
  label: string;
  valor: string | number | null | undefined;
}) {
  return (
    <View style={styles.detalheItem}>
      <Text style={styles.detalheLabel}>{label}</Text>
      <Text style={styles.detalheValor}>
        {valor !== null && valor !== undefined && String(valor).trim() !== ""
          ? String(valor)
          : "Não informado"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 32, backgroundColor: "#F4F7FB" },
  cabecalho: { alignItems: "center", marginBottom: 28, gap: 16 },
  cabecalhoTexto: { alignItems: "center" },
  titulo: {
    fontSize: 34,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  subtitulo: {
    fontSize: 17,
    color: "#4B5563",
    marginTop: 8,
    textAlign: "center",
  },
  contador: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
  },
  contadorTexto: { color: "#1D4ED8", fontSize: 24, fontWeight: "800" },
  pesquisaContainer: {
    height: 58,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 26,
  },
  inputPesquisa: {
    flex: 1,
    height: "100%",
    outlineStyle: "none" as any,
    color: "#111827",
    fontSize: 17,
  },
  estadoContainer: {
    flex: 1,
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 25,
  },
  estadoTexto: { color: "#4B5563", fontSize: 17, textAlign: "center" },
  erroTexto: {
    color: "#DC2626",
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  vazioTitulo: {
    color: "#111827",
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  botaoTentar: {
    backgroundColor: "#1E90FF",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 6,
  },
  botaoTentarTexto: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },
  tabelaContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    overflow: "hidden",
  },
  tabelaScroll: { flexGrow: 1 },
  tabelaInterna: { flex: 1, minWidth: 1060 },
  linhaCabecalho: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF2F7",
    minHeight: 58,
  },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 76,
    borderTopWidth: 1,
    borderTopColor: "#EDF0F3",
  },
  coluna: {
    color: "#374151",
    fontSize: 14,
    fontWeight: "800",
    paddingHorizontal: 13,
    textAlign: "center",
    textTransform: "uppercase",
  },
  celula: {
    color: "#1F2937",
    fontSize: 16,
    paddingHorizontal: 13,
    textAlign: "center",
  },
  negrito: { fontWeight: "700", color: "#111827" },
  colPaciente: { flex: 1, minWidth: 210 },
  colData: { flex: 1, minWidth: 190 },
  colQueixa: { flex: 1, minWidth: 220 },
  colTriagem: { flex: 1, minWidth: 150 },
  colDestino: { flex: 1, minWidth: 160 },
  colAcao: { flex: 1, minWidth: 130 },
  centro: { alignItems: "center", justifyContent: "center" },
  badge: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20 },
  badgeTexto: { fontSize: 13, fontWeight: "800" },
  bgVermelho: { backgroundColor: "#FEE2E2" },
  fgVermelho: { color: "#B91C1C" },
  bgLaranja: { backgroundColor: "#FFEDD5" },
  fgLaranja: { color: "#C2410C" },
  bgAmarelo: { backgroundColor: "#FEF9C3" },
  fgAmarelo: { color: "#A16207" },
  bgVerde: { backgroundColor: "#DCFCE7" },
  fgVerde: { color: "#15803D" },
  bgAzul: { backgroundColor: "#DBEAFE" },
  fgAzul: { color: "#1D4ED8" },
  bgPadrao: { backgroundColor: "#F3F4F6" },
  fgPadrao: { color: "#4B5563" },
  botaoDetalhes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#1D63ED",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  botaoDetalhesTexto: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 640,
    maxHeight: "90%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 28,
  },
  modalScroll: { maxHeight: 460 },
  modalCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 22,
    gap: 12,
  },
  modalCabecalhoTexto: { flex: 1, alignItems: "center" },
  modalTitulo: {
    fontSize: 25,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  modalSubtitulo: {
    fontSize: 16,
    color: "#4B5563",
    marginTop: 6,
    textAlign: "center",
  },
  detalheItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#EDF0F3",
    paddingVertical: 14,
    alignItems: "center",
  },
  detalheLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 5,
    textAlign: "center",
    textTransform: "uppercase",
  },
  detalheValor: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    textAlign: "center",
  },
  botaoFechar: {
    backgroundColor: "#1E90FF",
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 22,
  },
  botaoFecharTexto: { color: "#FFFFFF", fontWeight: "700", fontSize: 17 },
});