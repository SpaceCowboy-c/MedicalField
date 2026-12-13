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
  Pessoa,
  Prontuario,
  buscarPessoas,
  buscarProntuarios,
} from "../../services/medicalfield_service";

type Props = {
  token: string;
};

export default function ProntuariosScreen({ token }: Props) {
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [selecionado, setSelecionado] = useState<{
    prontuario: Prontuario;
    pessoa?: Pessoa;
  } | null>(null);

  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const [listaProntuarios, listaPessoas] = await Promise.all([
        buscarProntuarios(token),
        buscarPessoas(token).catch(() => [] as Pessoa[]),
      ]);

      setProntuarios(Array.isArray(listaProntuarios) ? listaProntuarios : []);
      setPessoas(Array.isArray(listaPessoas) ? listaPessoas : []);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os prontuários."
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, [token]);

  const pessoaPorId = useMemo(() => {
    const mapa = new Map<string, Pessoa>();
    for (const p of pessoas) {
      mapa.set(p.id, p);
    }
    return mapa;
  }, [pessoas]);

  const prontuariosFiltrados = useMemo(() => {
    const termo = pesquisa.toLowerCase().trim();
    if (!termo) return prontuarios;

    return prontuarios.filter((pr) => {
      const pessoa = pessoaPorId.get(pr.pessoaId);
      const nome = pessoa?.nome?.toLowerCase() ?? "";
      const cpf = pessoa?.cpf?.replace(/\D/g, "") ?? "";
      const pesquisaCpf = termo.replace(/\D/g, "");
      const tipo = pr.tipoSanguineo?.toLowerCase() ?? "";
      const alergias = pr.alergias?.toLowerCase() ?? "";
      const cronicas = pr.condicoesCronicas?.toLowerCase() ?? "";

      return (
        nome.includes(termo) ||
        (pesquisaCpf.length > 0 && cpf.includes(pesquisaCpf)) ||
        tipo.includes(termo) ||
        alergias.includes(termo) ||
        cronicas.includes(termo)
      );
    });
  }, [prontuarios, pessoaPorId, pesquisa]);

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.titulo}>Prontuários médicos</Text>
          <Text style={styles.subtitulo}>
            Consulte alergias, condições crónicas, uso contínuo e histórico clínico.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons name="document-text-outline" size={26} color="#1D4ED8" />
          <Text style={styles.contadorTexto}>{prontuarios.length}</Text>
        </View>
      </View>

      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={24} color="#4B5563" />
        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por paciente, CPF, tipo sanguíneo ou condição..."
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
          <Text style={styles.estadoTexto}>A carregar prontuários...</Text>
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

      {!carregando && erro === "" && prontuariosFiltrados.length === 0 && (
        <View style={styles.estadoContainer}>
          <Ionicons name="document-text-outline" size={52} color="#6B7280" />
          <Text style={styles.vazioTitulo}>
            {prontuarios.length === 0
              ? "Nenhum prontuário cadastrado"
              : "Nenhum prontuário encontrado"}
          </Text>
          <Text style={styles.estadoTexto}>
            {prontuarios.length === 0
              ? "Os prontuários registados aparecerão aqui."
              : "Tente pesquisar por outro nome, CPF ou informação clínica."}
          </Text>
        </View>
      )}

      {!carregando && erro === "" && prontuariosFiltrados.length > 0 && (
        <View style={styles.tabelaContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.tabelaScroll}
          >
            <View style={styles.tabelaInterna}>
              <View style={styles.linhaCabecalho}>
                <Text style={[styles.coluna, styles.colPaciente]}>Paciente</Text>
                <Text style={[styles.coluna, styles.colTipo]}>Tipo Sang.</Text>
                <Text style={[styles.coluna, styles.colAlergias]}>Alergias</Text>
                <Text style={[styles.coluna, styles.colCronicas]}>
                  Condições Crónicas
                </Text>
                <Text style={[styles.coluna, styles.colAcao]}>Ação</Text>
              </View>

              {prontuariosFiltrados.map((pr) => {
                const pessoa = pessoaPorId.get(pr.pessoaId);
                return (
                  <View key={pr.id} style={styles.linha}>
                    <Text
                      style={[styles.celula, styles.colPaciente, styles.negrito]}
                      numberOfLines={1}
                    >
                      {pessoa?.nome || `Pessoa #${pr.pessoaId}`}
                    </Text>

                    <Text style={[styles.celula, styles.colTipo, styles.negrito]}>
                      {pr.tipoSanguineo || "—"}
                    </Text>

                    <Text
                      style={[styles.celula, styles.colAlergias]}
                      numberOfLines={1}
                    >
                      {pr.alergias || "Nenhuma informada"}
                    </Text>

                    <Text
                      style={[styles.celula, styles.colCronicas]}
                      numberOfLines={1}
                    >
                      {pr.condicoesCronicas || "Nenhuma informada"}
                    </Text>

                    <View style={[styles.colAcao, styles.acaoContainer]}>
                      <TouchableOpacity
                        style={styles.botaoDetalhes}
                        onPress={() =>
                          setSelecionado({ prontuario: pr, pessoa })
                        }
                      >
                        <Ionicons
                          name="eye-outline"
                          size={20}
                          color="#FFFFFF"
                        />
                        <Text style={styles.botaoDetalhesTexto}>Detalhes</Text>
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
                <Text style={styles.modalTitulo}>Prontuário completo</Text>
                <Text style={styles.modalSubtitulo}>
                  {selecionado?.pessoa?.nome ||
                    `Prontuário #${selecionado?.prontuario.id ?? ""}`}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelecionado(null)}>
                <Ionicons name="close" size={30} color="#374151" />
              </TouchableOpacity>
            </View>

            {selecionado && (
              <ScrollView style={styles.modalScroll}>
                <ItemDetalhe
                  label="Paciente"
                  valor={selecionado.pessoa?.nome}
                />
                <ItemDetalhe label="CPF" valor={selecionado.pessoa?.cpf} />
                <ItemDetalhe
                  label="Tipo sanguíneo"
                  valor={selecionado.prontuario.tipoSanguineo}
                />
                <ItemDetalhe
                  label="Alergias"
                  valor={selecionado.prontuario.alergias}
                />
                <ItemDetalhe
                  label="Condições crónicas"
                  valor={selecionado.prontuario.condicoesCronicas}
                />
                <ItemDetalhe
                  label="Medicamentos de uso contínuo"
                  valor={selecionado.prontuario.usoContinuo}
                />
                <ItemDetalhe
                  label="Observações clínicas"
                  valor={selecionado.prontuario.observacoes}
                />
                <ItemDetalhe
                  label="ID do prontuário"
                  valor={selecionado.prontuario.id}
                />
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
  valor: string | null | undefined;
}) {
  return (
    <View style={styles.detalheItem}>
      <Text style={styles.detalheLabel}>{label}</Text>
      <Text style={styles.detalheValor}>{valor || "Não informado"}</Text>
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
  tabelaInterna: { flex: 1, minWidth: 970 },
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
  colPaciente: { flex: 1, minWidth: 220 },
  colTipo: { flex: 1, minWidth: 130 },
  colAlergias: { flex: 1, minWidth: 230 },
  colCronicas: { flex: 1, minWidth: 240 },
  colAcao: { flex: 1, minWidth: 150 },
  acaoContainer: { alignItems: "center", justifyContent: "center" },
  botaoDetalhes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#1D63ED",
    paddingHorizontal: 14,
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
    maxWidth: 620,
    maxHeight: "88%",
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