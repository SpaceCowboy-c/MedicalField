import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  StyleSheet,
} from "react-native";

import {
  Medicamento,
  buscarMedicamentos,
} from "../../services/api_service";

type Props = {
  token: string;
};

export default function MedicamentosScreen({ token }: Props) {
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [medicamentoSelecionado, setMedicamentoSelecionado] =
    useState<Medicamento | null>(null);

  async function carregarMedicamentos() {
    try {
      setCarregando(true);
      setErro("");

      const dados = await buscarMedicamentos(token);
      setMedicamentos(dados);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os medicamentos."
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarMedicamentos();
  }, [token]);

  const medicamentosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();

    return medicamentos.filter((medicamento) =>
      [
        medicamento.nome,
        medicamento.principioAtivo,
        medicamento.apresentacao,
      ]
        .join(" ")
        .toLowerCase()
        .includes(termo)
    );
  }, [medicamentos, busca]);

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.titulo}>Medicamentos</Text>
          <Text style={styles.subtitulo}>
            Consulte os medicamentos cadastrados no sistema
          </Text>
        </View>

        <View style={styles.contador}>
          <Text style={styles.contadorNumero}>
            {medicamentos.length}
          </Text>
          <Text style={styles.contadorTexto}>Cadastrados</Text>
        </View>
      </View>

      <TextInput
        style={styles.busca}
        placeholder="Buscar por nome, princípio ativo ou apresentação..."
        placeholderTextColor="#6B7280"
        value={busca}
        onChangeText={setBusca}
      />

      {carregando ? (
        <View style={styles.estado}>
          <ActivityIndicator size="large" color="#E27B1D" />
          <Text style={styles.estadoTexto}>
            Carregando medicamentos...
          </Text>
        </View>
      ) : erro ? (
        <View style={styles.estado}>
          <Text style={styles.erro}>{erro}</Text>
          <TouchableOpacity
            style={styles.botao}
            onPress={carregarMedicamentos}
          >
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.tabelaContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.tabelaScroll}
          >
            <View style={styles.tabelaInterna}>
              <View style={styles.linhaCabecalho}>
                <Text style={[styles.coluna, styles.colunaNome]}>
                  Medicamento
                </Text>
                <Text style={[styles.coluna, styles.colunaPrincipio]}>
                  Princípio ativo
                </Text>
                <Text style={[styles.coluna, styles.colunaApresentacao]}>
                  Apresentação
                </Text>
                <Text style={[styles.coluna, styles.colunaDose]}>
                  Dose máxima/dia
                </Text>
                <Text style={[styles.coluna, styles.colunaAcao]}>
                  Ação
                </Text>
              </View>

              {medicamentosFiltrados.map((medicamento) => (
                <View key={medicamento.id} style={styles.linha}>
                  <Text
                    style={[styles.celula, styles.colunaNome, styles.negrito]}
                  >
                    {medicamento.nome}
                  </Text>

                  <Text style={[styles.celula, styles.colunaPrincipio]}>
                    {medicamento.principioAtivo || "Não informado"}
                  </Text>

                  <Text style={[styles.celula, styles.colunaApresentacao]}>
                    {medicamento.apresentacao || "Não informada"}
                  </Text>

                  <Text style={[styles.celula, styles.colunaDose]}>
                    {medicamento.doseMaximaDiaMg != null
                      ? `${medicamento.doseMaximaDiaMg} mg`
                      : "Não informada"}
                  </Text>

                  <View style={[styles.colunaAcao, styles.acao]}>
                    <TouchableOpacity
                      style={styles.botaoVisualizar}
                      onPress={() =>
                        setMedicamentoSelecionado(medicamento)
                      }
                    >
                      <Text style={styles.link}>Visualizar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {medicamentosFiltrados.length === 0 && (
                <Text style={styles.vazio}>
                  Nenhum medicamento encontrado.
                </Text>
              )}
            </View>
          </ScrollView>
        </View>
      )}

      <Modal
        visible={medicamentoSelecionado !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMedicamentoSelecionado(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <Text style={styles.modalTitulo}>
                Detalhes do medicamento
              </Text>

              <TouchableOpacity
                onPress={() => setMedicamentoSelecionado(null)}
              >
                <Text style={styles.fechar}>✕</Text>
              </TouchableOpacity>
            </View>

            {medicamentoSelecionado && (
              <ScrollView>
                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>Nome</Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.nome}
                  </Text>
                </View>

                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>Princípio ativo</Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.principioAtivo || "Não informado"}
                  </Text>
                </View>

                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>Apresentação</Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.apresentacao || "Não informada"}
                  </Text>
                </View>

                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>
                    Dose máxima diária
                  </Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.doseMaximaDiaMg != null
                      ? `${medicamentoSelecionado.doseMaximaDiaMg} mg`
                      : "Não informada"}
                  </Text>
                </View>

                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>Contraindicações</Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.contraindicacoes ||
                      "Não informadas"}
                  </Text>
                </View>

                <View style={styles.detalhe}>
                  <Text style={styles.detalheLabel}>Código</Text>
                  <Text style={styles.detalheValor}>
                    {medicamentoSelecionado.id}
                  </Text>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 32,
    backgroundColor: "#F7F8FA",
  },
  cabecalho: {
    alignItems: "center",
    marginBottom: 28,
    gap: 16,
  },
  cabecalhoTexto: {
    alignItems: "center",
  },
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
    backgroundColor: "#FFE8D1",
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 12,
    alignItems: "center",
  },
  contadorNumero: {
    color: "#C2610C",
    fontSize: 26,
    fontWeight: "800",
  },
  contadorTexto: {
    color: "#8B4A12",
    fontSize: 14,
    fontWeight: "700",
  },
  busca: {
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginBottom: 26,
    fontSize: 17,
    color: "#111827",
  },
  estado: {
    flex: 1,
    minHeight: 240,
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },
  estadoTexto: {
    color: "#4B5563",
    fontSize: 17,
    textAlign: "center",
  },
  erro: {
    color: "#C0392B",
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
  },
  botao: {
    backgroundColor: "#E27B1D",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
  },
  botaoTexto: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 16,
  },
  tabelaContainer: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    overflow: "hidden",
  },
  tabelaScroll: {
    flexGrow: 1,
  },
  tabelaInterna: {
    flex: 1,
    minWidth: 890,
  },
  linhaCabecalho: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1ECE6",
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
  coluna: {
    fontSize: 14,
    fontWeight: "800",
    color: "#374151",
    textAlign: "center",
    textTransform: "uppercase",
  },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#EEE",
    paddingVertical: 20,
    paddingHorizontal: 12,
  },
  celula: {
    fontSize: 16,
    color: "#1F2937",
    textAlign: "center",
  },
  negrito: {
    fontWeight: "700",
    color: "#111827",
  },
  colunaNome: {
    flex: 1,
    minWidth: 200,
  },
  colunaPrincipio: {
    flex: 1,
    minWidth: 200,
  },
  colunaApresentacao: {
    flex: 1,
    minWidth: 190,
  },
  colunaDose: {
    flex: 1,
    minWidth: 160,
  },
  colunaAcao: {
    flex: 1,
    minWidth: 140,
  },
  acao: {
    alignItems: "center",
    justifyContent: "center",
  },
  botaoVisualizar: {
    backgroundColor: "#E27B1D",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  link: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 15,
  },
  vazio: {
    padding: 30,
    color: "#4B5563",
    textAlign: "center",
    fontSize: 17,
  },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    backgroundColor: "#FFF",
    width: "100%",
    maxWidth: 620,
    maxHeight: "88%",
    borderRadius: 16,
    padding: 28,
  },
  modalCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitulo: {
    flex: 1,
    fontSize: 25,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  fechar: {
    fontSize: 26,
    color: "#374151",
    padding: 6,
  },
  detalhe: {
    marginBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
    paddingBottom: 14,
    alignItems: "center",
  },
  detalheLabel: {
    color: "#6B7280",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 6,
    textAlign: "center",
    textTransform: "uppercase",
  },
  detalheValor: {
    color: "#111827",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
  },
});