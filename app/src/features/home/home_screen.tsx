import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Profissional } from "../../services/auth_service";
import {
  Atendimento,
  Medicamento,
  Pessoa,
  Prontuario,
  buscarAtendimentos,
  buscarMedicamentos,
  buscarPessoas,
  buscarProntuarios,
} from "../../services/medicalfield_service";

type Props = {
  profissional: Profissional;
  token: string;
  aoSair: () => void;
};

function formatarDataHora(iso?: string | null): string {
  if (!iso) return "Não informado";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-PT");
}

function obterEstiloClassificacao(classificacao?: string | null) {
  const normalizada = (classificacao || "").toUpperCase().trim();

  switch (normalizada) {
    case "VERMELHO":
      return {
        badge: styles.classificacaoVermelho,
        texto: styles.textoVermelho,
        rotulo: "VERMELHO",
      };
    case "LARANJA":
      return {
        badge: styles.classificacaoLaranja,
        texto: styles.textoLaranja,
        rotulo: "LARANJA",
      };
    case "AMARELO":
      return {
        badge: styles.classificacaoAmarelo,
        texto: styles.textoAmarelo,
        rotulo: "AMARELO",
      };
    case "VERDE":
      return {
        badge: styles.classificacaoVerde,
        texto: styles.textoVerde,
        rotulo: "VERDE",
      };
    case "AZUL":
      return {
        badge: styles.classificacaoAzul,
        texto: styles.textoAzul,
        rotulo: "AZUL",
      };
    default:
      return {
        badge: styles.classificacaoPadrao,
        texto: styles.textoPadrao,
        rotulo: normalizada || "NÃO INFORMADO",
      };
  }
}

export default function HomeAdminScreen({
  profissional,
  token,
  aoSair,
}: Props) {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");
  const [atendimentoSelecionado, setAtendimentoSelecionado] =
    useState<Atendimento | null>(null);

  async function carregarResumo(silencioso = false) {
    try {
      if (!silencioso) {
        setCarregando(true);
      } else {
        setAtualizando(true);
      }
      setErro("");

      const [listaPessoas, listaProntuarios, listaAtendimentos, listaMeds] =
        await Promise.all([
          buscarPessoas(token),
          buscarProntuarios(token),
          buscarAtendimentos(token),
          buscarMedicamentos(token),
        ]);

      setPessoas(Array.isArray(listaPessoas) ? listaPessoas : []);
      setProntuarios(Array.isArray(listaProntuarios) ? listaProntuarios : []);
      setAtendimentos(
        Array.isArray(listaAtendimentos) ? listaAtendimentos : []
      );
      setMedicamentos(Array.isArray(listaMeds) ? listaMeds : []);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os indicadores do painel."
      );
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }

  useEffect(() => {
    carregarResumo(false);
  }, [token]);

  const pessoaPorProntuario = useMemo(() => {
    const mapa = new Map<string, Pessoa>();
    for (const pr of prontuarios) {
      const pessoa = pessoas.find((p) => p.id === pr.pessoaId);
      if (pessoa) {
        mapa.set(pr.id, pessoa);
      }
    }
    return mapa;
  }, [prontuarios, pessoas]);

  const ultimosAtendimentos = useMemo(() => {
    return [...atendimentos]
      .sort((a, b) => {
        const ta = new Date(a.dataHora || 0).getTime();
        const tb = new Date(b.dataHora || 0).getTime();
        return tb - ta;
      })
      .slice(0, 10);
  }, [atendimentos]);

  const pessoaSelecionada = atendimentoSelecionado
    ? pessoaPorProntuario.get(atendimentoSelecionado.prontuarioId)
    : undefined;

  return (
    <ScrollView
      style={styles.homeTela}
      contentContainerStyle={styles.homeConteudo}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.homeCabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.titulo}>Visão geral do sistema</Text>
          <Text style={styles.subtitulo}>
            Bem-vindo(a), {profissional.nome || "Administrador"} • Perfil ADMIN
          </Text>
        </View>

        <View style={styles.acoesTopo}>
          <TouchableOpacity
            style={styles.botaoAtualizar}
            onPress={() => carregarResumo(true)}
            disabled={atualizando || carregando}
          >
            <Ionicons name="refresh-outline" size={20} color="#1D63ED" />
            <Text style={styles.textoBotaoAtualizar}>
              {atualizando ? "A atualizar..." : "Atualizar"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.homeBotaoSair} onPress={aoSair}>
            <Ionicons name="log-out-outline" size={21} color="#FFFFFF" />
            <Text style={styles.textoBotaoSair}>Sair</Text>
          </TouchableOpacity>
        </View>
      </View>

      {erro !== "" && (
        <View style={styles.homeErro}>
          <Text style={styles.textoErro}>{erro}</Text>
        </View>
      )}

      <View style={styles.homeIndicadores}>
        <View style={styles.homeCard}>
          <Text style={styles.cardTitulo}>Pessoas cadastradas</Text>
          <Text style={styles.cardNumero}>{pessoas.length}</Text>
        </View>

        <View style={styles.homeCard}>
          <Text style={styles.cardTitulo}>Prontuários médicos</Text>
          <Text style={styles.cardNumero}>{prontuarios.length}</Text>
        </View>

        <View style={styles.homeCard}>
          <Text style={styles.cardTitulo}>Atendimentos registados</Text>
          <Text style={styles.cardNumero}>{atendimentos.length}</Text>
        </View>

        <View style={styles.homeCard}>
          <Text style={styles.cardTitulo}>Medicamentos de apoio</Text>
          <Text style={styles.cardNumero}>{medicamentos.length}</Text>
        </View>
      </View>

      <View style={styles.homeAtendimentos}>
        <Text style={styles.subtituloSecao}>Últimos atendimentos</Text>

        {carregando ? (
          <View style={styles.homeCarregando}>
            <ActivityIndicator size="large" color="#1E90FF" />
            <Text style={styles.textoCarregando}>
              A carregar atendimentos...
            </Text>
          </View>
        ) : ultimosAtendimentos.length === 0 ? (
          <Text style={styles.homeSemDados}>
            Nenhum atendimento registado até ao momento.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.tabelaScroll}
          >
            <View style={styles.homeTabela}>
              <View style={styles.linhaCabecalho}>
                <Text style={[styles.th, styles.colPaciente]}>Paciente</Text>
                <Text style={[styles.th, styles.colData]}>Data / Hora</Text>
                <Text style={[styles.th, styles.colQueixa]}>
                  Queixa principal
                </Text>
                <Text style={[styles.th, styles.colTriagem]}>Classificação</Text>
                <Text style={[styles.th, styles.colDestino]}>Destino</Text>
                <Text style={[styles.th, styles.colAcao]}>Detalhes</Text>
              </View>

              {ultimosAtendimentos.map((at) => {
                const pessoa = pessoaPorProntuario.get(at.prontuarioId);
                const badge = obterEstiloClassificacao(at.triagemClassificacao);

                return (
                  <View key={at.id} style={styles.linhaDado}>
                    <Text
                      style={[styles.td, styles.colPaciente, styles.tdNegrito]}
                      numberOfLines={1}
                    >
                      {pessoa?.nome || `Prontuário ${at.prontuarioId}`}
                    </Text>

                    <Text style={[styles.td, styles.colData]}>
                      {formatarDataHora(at.dataHora)}
                    </Text>

                    <Text
                      style={[styles.td, styles.colQueixa]}
                      numberOfLines={1}
                    >
                      {at.queixaPrincipal || "Não informada"}
                    </Text>

                    <View style={[styles.tdCentro, styles.colTriagem]}>
                      <View style={[styles.classificacao, badge.badge]}>
                        <Text style={[styles.textoClassificacao, badge.texto]}>
                          {badge.rotulo}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[styles.td, styles.colDestino]}
                      numberOfLines={1}
                    >
                      {at.destino || "Não informado"}
                    </Text>

                    <View style={[styles.tdCentro, styles.colAcao]}>
                      <TouchableOpacity
                        style={styles.botaoVer}
                        onPress={() => setAtendimentoSelecionado(at)}
                      >
                        <Text style={styles.textoBotaoVer}>Ver</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>

      <Modal
        visible={atendimentoSelecionado !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAtendimentoSelecionado(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View style={styles.modalCabecalhoTexto}>
                <Text style={styles.modalTitulo}>Detalhes do atendimento</Text>
                <Text style={styles.modalSubtitulo}>
                  {pessoaSelecionada?.nome ||
                    `Prontuário ${atendimentoSelecionado?.prontuarioId ?? ""}`}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalFecharIcone}
                onPress={() => setAtendimentoSelecionado(null)}
              >
                <Ionicons name="close" size={28} color="#374151" />
              </TouchableOpacity>
            </View>

            {atendimentoSelecionado && (
              <ScrollView style={styles.modalScroll}>
                <LinhaInfo
                  rotulo="Data e hora"
                  valor={formatarDataHora(atendimentoSelecionado.dataHora)}
                />
                <LinhaInfo
                  rotulo="Local"
                  valor={atendimentoSelecionado.localDescricao}
                />
                <LinhaInfo
                  rotulo="Queixa principal"
                  valor={atendimentoSelecionado.queixaPrincipal}
                />
                <LinhaInfo
                  rotulo="Protocolo / Classificação"
                  valor={`${atendimentoSelecionado.triagemProtocolo || "-"} / ${
                    atendimentoSelecionado.triagemClassificacao || "-"
                  }`}
                />
                <LinhaInfo
                  rotulo="Pressão arterial"
                  valor={
                    atendimentoSelecionado.pressaoSistolica ||
                    atendimentoSelecionado.pressaoDiastolica
                      ? `${atendimentoSelecionado.pressaoSistolica ?? "-"}/${
                          atendimentoSelecionado.pressaoDiastolica ?? "-"
                        } mmHg`
                      : "Não informado"
                  }
                />
                <LinhaInfo
                  rotulo="FC / FR / SpO2 / Temp"
                  valor={`FC: ${atendimentoSelecionado.freqCardiaca ?? "-"} • FR: ${
                    atendimentoSelecionado.freqRespiratoria ?? "-"
                  } • SpO2: ${atendimentoSelecionado.saturacaoO2 ?? "-"}% • Temp: ${
                    atendimentoSelecionado.temperatura ?? "-"
                  } °C`}
                />
                <LinhaInfo
                  rotulo="Procedimentos"
                  valor={atendimentoSelecionado.procedimentos}
                />
                <LinhaInfo
                  rotulo="Destino"
                  valor={atendimentoSelecionado.destino}
                />
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.botaoFechar}
              onPress={() => setAtendimentoSelecionado(null)}
            >
              <Text style={styles.textoBotaoFechar}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function LinhaInfo({
  rotulo,
  valor,
}: {
  rotulo: string;
  valor: string | number | null | undefined;
}) {
  return (
    <View style={styles.linhaInfo}>
      <Text style={styles.rotuloInfo}>{rotulo}</Text>
      <Text style={styles.valorInfo}>
        {valor !== null && valor !== undefined && String(valor).trim() !== ""
          ? String(valor)
          : "Não informado"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  homeTela: { flex: 1, backgroundColor: "#F4F7FB" },
  homeConteudo: {
    maxWidth: 1400,
    width: "100%",
    alignSelf: "center",
    paddingVertical: 40,
    paddingHorizontal: 32,
    paddingBottom: 90,
  },
  homeCabecalho: {
    alignItems: "center",
    gap: 20,
    marginBottom: 34,
  },
  cabecalhoTexto: { alignItems: "center" },
  titulo: {
    fontSize: 36,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitulo: { fontSize: 18, color: "#4B5563", textAlign: "center" },
  acoesTopo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  botaoAtualizar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#93C5FD",
    paddingVertical: 13,
    paddingHorizontal: 22,
    borderRadius: 10,
  },
  textoBotaoAtualizar: { color: "#1D63ED", fontSize: 16, fontWeight: "700" },
  homeBotaoSair: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  textoBotaoSair: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  homeErro: {
    marginBottom: 22,
    padding: 18,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
  },
  textoErro: {
    color: "#B91C1C",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  homeIndicadores: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 22,
    marginBottom: 36,
  },
  homeCard: {
    flex: 1,
    minWidth: 240,
    paddingVertical: 30,
    paddingHorizontal: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTitulo: {
    fontSize: 17,
    fontWeight: "700",
    color: "#4B5563",
    marginBottom: 14,
    textAlign: "center",
  },
  cardNumero: {
    fontSize: 48,
    fontWeight: "800",
    color: "#1D63ED",
    textAlign: "center",
  },
  homeAtendimentos: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    padding: 28,
  },
  subtituloSecao: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 22,
    textAlign: "center",
  },
  homeCarregando: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 22,
  },
  textoCarregando: { color: "#4B5563", fontSize: 16 },
  homeSemDados: {
    textAlign: "center",
    color: "#4B5563",
    fontSize: 17,
    paddingVertical: 24,
  },
  tabelaScroll: { flexGrow: 1 },
  homeTabela: { flex: 1, minWidth: 1020 },
  linhaCabecalho: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF2F7",
    borderBottomWidth: 1,
    borderBottomColor: "#D1D5DB",
    paddingVertical: 16,
  },
  linhaDado: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#EDF0F3",
    paddingVertical: 18,
  },
  th: {
    color: "#374151",
    fontSize: 14,
    fontWeight: "800",
    paddingHorizontal: 12,
    textAlign: "center",
    textTransform: "uppercase",
  },
  td: {
    color: "#1F2937",
    fontSize: 16,
    paddingHorizontal: 12,
    textAlign: "center",
  },
  tdNegrito: { fontWeight: "700", color: "#111827" },
  tdCentro: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  colPaciente: { flex: 1, minWidth: 200 },
  colData: { flex: 1, minWidth: 190 },
  colQueixa: { flex: 1, minWidth: 210 },
  colTriagem: { flex: 1, minWidth: 150 },
  colDestino: { flex: 1, minWidth: 150 },
  colAcao: { flex: 1, minWidth: 120 },
  classificacao: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  textoClassificacao: { fontSize: 13, fontWeight: "800" },
  classificacaoVermelho: { backgroundColor: "#FEE2E2" },
  textoVermelho: { color: "#B91C1C" },
  classificacaoLaranja: { backgroundColor: "#FFEDD5" },
  textoLaranja: { color: "#C2410C" },
  classificacaoAmarelo: { backgroundColor: "#FEF9C3" },
  textoAmarelo: { color: "#A16207" },
  classificacaoVerde: { backgroundColor: "#DCFCE7" },
  textoVerde: { color: "#15803D" },
  classificacaoAzul: { backgroundColor: "#DBEAFE" },
  textoAzul: { color: "#1D4ED8" },
  classificacaoPadrao: { backgroundColor: "#F3F4F6" },
  textoPadrao: { color: "#4B5563" },
  botaoVer: {
    backgroundColor: "#1D63ED",
    paddingVertical: 9,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  textoBotaoVer: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "88%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 28,
  },
  modalCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 22,
    gap: 12,
  },
  modalCabecalhoTexto: { flex: 1, alignItems: "center" },
  modalFecharIcone: { padding: 4 },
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
  modalScroll: { maxHeight: 440 },
  linhaInfo: {
    borderBottomWidth: 1,
    borderBottomColor: "#EDF0F3",
    paddingVertical: 14,
    alignItems: "center",
  },
  rotuloInfo: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 5,
    textAlign: "center",
    textTransform: "uppercase",
  },
  valorInfo: {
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
  textoBotaoFechar: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});