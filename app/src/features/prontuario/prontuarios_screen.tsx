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
  Prontuario,
  buscarProntuarios,
  Pessoa,
  buscarPessoas,
} from "../../services/api_service";

type Props = {
  token: string;
};

export default function ProntuariosScreen({ token }: Props) {
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [prontuarioSelecionado, setProntuarioSelecionado] =
    useState<Prontuario | null>(null);

  // Busca prontuários e pessoas para relacionar os registros
  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const [dadosProntuarios, dadosPessoas] = await Promise.all([
        buscarProntuarios(token),
        buscarPessoas(token),
      ]);

      setProntuarios(dadosProntuarios);
      setPessoas(dadosPessoas);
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

  // Localiza a pessoa relacionada ao prontuário
  function buscarNomePessoa(pessoaId: string) {
    const pessoa = pessoas.find((item) => item.id === pessoaId);

    return pessoa?.nome || "Pessoa não encontrada";
  }

  // Filtra os prontuários
  const prontuariosFiltrados = useMemo(() => {
    const termo = pesquisa.toLowerCase().trim();

    if (!termo) return prontuarios;

    return prontuarios.filter((prontuario) => {
      const nomePessoa = buscarNomePessoa(prontuario.pessoaId).toLowerCase();

      return (
        nomePessoa.includes(termo) ||
        prontuario.tipoSanguineo?.toLowerCase().includes(termo) ||
        prontuario.alergias?.toLowerCase().includes(termo) ||
        prontuario.condicoesCronicas?.toLowerCase().includes(termo)
      );
    });
  }, [prontuarios, pessoas, pesquisa]);

  return (
    <View style={styles.container}>
      {/* Cabeçalho */}
      <View style={styles.cabecalho}>
        <View>
          <Text style={styles.titulo}>Prontuários</Text>
          <Text style={styles.subtitulo}>
            Consulte as informações clínicas registradas no sistema.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons
            name="document-text-outline"
            size={20}
            color="#7A0A96"
          />
          <Text style={styles.contadorTexto}>{prontuarios.length}</Text>
        </View>
      </View>

      {/* Pesquisa */}
      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={20} color="#777" />

        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por pessoa, tipo sanguíneo ou alergia..."
          placeholderTextColor="#999"
          value={pesquisa}
          onChangeText={setPesquisa}
        />

        {pesquisa.length > 0 && (
          <TouchableOpacity onPress={() => setPesquisa("")}>
            <Ionicons name="close-circle" size={20} color="#888" />
          </TouchableOpacity>
        )}
      </View>

      {/* Carregamento */}
      {carregando && (
        <View style={styles.estadoContainer}>
          <ActivityIndicator size="large" color="#7A0A96" />
          <Text style={styles.estadoTexto}>Carregando prontuários...</Text>
        </View>
      )}

      {/* Erro */}
      {!carregando && erro !== "" && (
        <View style={styles.estadoContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={32}
            color="#D64545"
          />
          <Text style={styles.erroTexto}>{erro}</Text>

          <TouchableOpacity
            style={styles.botaoTentar}
            onPress={carregarDados}
          >
            <Text style={styles.botaoTentarTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lista */}
      {!carregando && erro === "" && (
        <>
          {prontuariosFiltrados.length === 0 ? (
            <View style={styles.estadoContainer}>
              <Ionicons
                name="document-text-outline"
                size={38}
                color="#999"
              />

              <Text style={styles.vazioTitulo}>
                {prontuarios.length === 0
                  ? "Nenhum prontuário cadastrado"
                  : "Nenhum resultado encontrado"}
              </Text>

              <Text style={styles.estadoTexto}>
                {prontuarios.length === 0
                  ? "Os prontuários registrados aparecerão aqui."
                  : "Tente pesquisar usando outro termo."}
              </Text>
            </View>
          ) : (
            <View style={styles.tabelaContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  {/* Cabeçalho da tabela */}
                  <View style={styles.linhaCabecalho}>
                    <Text style={[styles.coluna, styles.colunaPessoa]}>
                      Pessoa
                    </Text>

                    <Text style={[styles.coluna, styles.colunaSangue]}>
                      Tipo sanguíneo
                    </Text>

                    <Text style={[styles.coluna, styles.colunaAlergias]}>
                      Alergias
                    </Text>

                    <Text style={[styles.coluna, styles.colunaCondicoes]}>
                      Condições crônicas
                    </Text>

                    <Text style={[styles.coluna, styles.colunaAcao]}>
                      Ação
                    </Text>
                  </View>

                  {/* Linhas da tabela */}
                  {prontuariosFiltrados.map((prontuario) => (
                    <View key={prontuario.id} style={styles.linha}>
                      <Text
                        style={[styles.celula, styles.colunaPessoa]}
                        numberOfLines={1}
                      >
                        {buscarNomePessoa(prontuario.pessoaId)}
                      </Text>

                      <Text style={[styles.celula, styles.colunaSangue]}>
                        {prontuario.tipoSanguineo || "Não informado"}
                      </Text>

                      <Text
                        style={[styles.celula, styles.colunaAlergias]}
                        numberOfLines={2}
                      >
                        {prontuario.alergias || "Não informado"}
                      </Text>

                      <Text
                        style={[styles.celula, styles.colunaCondicoes]}
                        numberOfLines={2}
                      >
                        {prontuario.condicoesCronicas || "Não informado"}
                      </Text>

                      <View
                        style={[styles.colunaAcao, styles.acaoContainer]}
                      >
                        <TouchableOpacity
                          style={styles.botaoDetalhes}
                          onPress={() =>
                            setProntuarioSelecionado(prontuario)
                          }
                        >
                          <Ionicons
                            name="eye-outline"
                            size={17}
                            color="#7A0A96"
                          />
                          <Text style={styles.botaoDetalhesTexto}>
                            Visualizar
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}
        </>
      )}

      {/* Modal de detalhes */}
      <Modal
        visible={prontuarioSelecionado !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setProntuarioSelecionado(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View>
                <Text style={styles.modalTitulo}>Dados do prontuário</Text>
                <Text style={styles.modalSubtitulo}>
                  Informações clínicas da pessoa
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setProntuarioSelecionado(null)}
              >
                <Ionicons name="close" size={25} color="#555" />
              </TouchableOpacity>
            </View>

            {prontuarioSelecionado && (
              <ScrollView style={styles.modalConteudo}>
                <Detalhe
                  label="Pessoa"
                  valor={buscarNomePessoa(prontuarioSelecionado.pessoaId)}
                />

                <Detalhe
                  label="Tipo sanguíneo"
                  valor={prontuarioSelecionado.tipoSanguineo}
                />

                <Detalhe
                  label="Alergias"
                  valor={prontuarioSelecionado.alergias}
                />

                <Detalhe
                  label="Condições crônicas"
                  valor={prontuarioSelecionado.condicoesCronicas}
                />

                <Detalhe
                  label="Uso contínuo de medicamentos"
                  valor={prontuarioSelecionado.usoContinuo}
                />

                <Detalhe
                  label="Observações"
                  valor={prontuarioSelecionado.observacoes}
                />

                <Detalhe
                  label="Identificador do prontuário"
                  valor={prontuarioSelecionado.id}
                />
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.botaoFechar}
              onPress={() => setProntuarioSelecionado(null)}
            >
              <Text style={styles.botaoFecharTexto}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Componente para apresentar cada informação no modal
function Detalhe({
  label,
  valor,
}: {
  label: string;
  valor: string | null | undefined;
}) {
  return (
    <View style={styles.detalheItem}>
      <Text style={styles.detalheLabel}>{label}</Text>
      <Text style={styles.detalheValor}>
        {valor || "Não informado"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 28,
    backgroundColor: "#F7F7F9",
  },
  cabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  titulo: {
    fontSize: 25,
    fontWeight: "700",
    color: "#222",
  },
  subtitulo: {
    fontSize: 14,
    color: "#777",
    marginTop: 6,
  },
  contador: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F1E7F4",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
  },
  contadorTexto: {
    color: "#7A0A96",
    fontSize: 16,
    fontWeight: "700",
  },
  pesquisaContainer: {
    height: 48,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 9,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 22,
  },
  inputPesquisa: {
    flex: 1,
    height: "100%",
    outlineStyle: "none" as any,
    color: "#333",
    fontSize: 14,
  },
  estadoContainer: {
    flex: 1,
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 25,
  },
  estadoTexto: {
    color: "#888",
    fontSize: 14,
    textAlign: "center",
  },
  erroTexto: {
    color: "#D64545",
    fontSize: 14,
    textAlign: "center",
  },
  vazioTitulo: {
    color: "#444",
    fontSize: 17,
    fontWeight: "600",
  },
  botaoTentar: {
    backgroundColor: "#7A0A96",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 7,
    marginTop: 5,
  },
  botaoTentarTexto: {
    color: "#FFF",
    fontWeight: "600",
  },
  tabelaContainer: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EAEAEA",
    overflow: "hidden",
  },
  linhaCabecalho: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F1F4",
    minHeight: 48,
  },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 62,
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  coluna: {
    color: "#555",
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 13,
  },
  celula: {
    color: "#444",
    fontSize: 13,
    paddingHorizontal: 13,
  },
  colunaPessoa: {
    width: 200,
  },
  colunaSangue: {
    width: 130,
  },
  colunaAlergias: {
    width: 190,
  },
  colunaCondicoes: {
    width: 210,
  },
  colunaAcao: {
    width: 125,
  },
  acaoContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  botaoDetalhes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F1E7F4",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
  },
  botaoDetalhesTexto: {
    color: "#7A0A96",
    fontSize: 12,
    fontWeight: "600",
  },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "85%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 25,
  },
  modalCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 22,
  },
  modalTitulo: {
    color: "#222",
    fontSize: 20,
    fontWeight: "700",
  },
  modalSubtitulo: {
    color: "#888",
    fontSize: 13,
    marginTop: 5,
  },
  modalConteudo: {
    flexGrow: 0,
  },
  detalheItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEEE",
    paddingBottom: 10,
    marginBottom: 13,
  },
  detalheLabel: {
    color: "#888",
    fontSize: 12,
    marginBottom: 4,
  },
  detalheValor: {
    color: "#333",
    fontSize: 14,
    fontWeight: "500",
  },
  botaoFechar: {
    backgroundColor: "#7A0A96",
    borderRadius: 7,
    padding: 12,
    alignItems: "center",
    marginTop: 20,
  },
  botaoFecharTexto: {
    color: "#FFF",
    fontWeight: "600",
  },
});