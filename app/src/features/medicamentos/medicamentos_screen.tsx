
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
        <View>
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
        placeholderTextColor="#999"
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
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View>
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
                <Text style={[styles.celula, styles.colunaNome]}>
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
    padding: 28,
    backgroundColor: "#F7F8FA",
  },
  cabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
    gap: 15,
  },
  titulo: {
    fontSize: 26,
    fontWeight: "700",
    color: "#222",
  },
  subtitulo: {
    fontSize: 14,
    color: "#777",
    marginTop: 6,
  },
  contador: {
    backgroundColor: "#FFF1E5",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  contadorNumero: {
    color: "#E27B1D",
    fontSize: 20,
    fontWeight: "700",
  },
  contadorTexto: {
    color: "#8B572A",
    fontSize: 12,
  },
  busca: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 9,
    padding: 13,
    marginBottom: 22,
    fontSize: 14,
    color: "#333",
  },
  estado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  estadoTexto: {
    color: "#777",
    fontSize: 14,
  },
  erro: {
    color: "#C0392B",
    textAlign: "center",
  },
  botao: {
    backgroundColor: "#E27B1D",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 8,
  },
  botaoTexto: {
    color: "#FFF",
    fontWeight: "600",
  },
  linhaCabecalho: {
    flexDirection: "row",
    backgroundColor: "#F0F1F3",
    borderRadius: 8,
    paddingVertical: 15,
    paddingHorizontal: 12,
  },
  coluna: {
    fontSize: 13,
    fontWeight: "700",
    color: "#555",
  },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
    paddingVertical: 17,
    paddingHorizontal: 12,
  },
  celula: {
    fontSize: 13,
    color: "#444",
  },
  colunaNome: {
    width: 190,
  },
  colunaPrincipio: {
    width: 190,
  },
  colunaApresentacao: {
    width: 170,
  },
  colunaDose: {
    width: 145,
  },
  colunaAcao: {
    width: 100,
  },
  acao: {
    alignItems: "flex-start",
  },
  link: {
    color: "#E27B1D",
    fontWeight: "600",
    fontSize: 13,
  },
  vazio: {
    padding: 25,
    color: "#888",
    textAlign: "center",
  },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    backgroundColor: "#FFF",
    width: "100%",
    maxWidth: 550,
    maxHeight: "85%",
    borderRadius: 14,
    padding: 24,
  },
  modalCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },
  modalTitulo: {
    fontSize: 19,
    fontWeight: "700",
    color: "#222",
  },
  fechar: {
    fontSize: 20,
    color: "#777",
    padding: 5,
  },
  detalhe: {
    marginBottom: 17,
  },
  detalheLabel: {
    color: "#888",
    fontSize: 12,
    marginBottom: 5,
  },
  detalheValor: {
    color: "#333",
    fontSize: 15,
    fontWeight: "500",
  },
});
