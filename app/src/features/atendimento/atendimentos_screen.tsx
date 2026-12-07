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
  buscarAtendimentos,
} from "../../services/api_service";

type Props = {
  token: string;
};

export default function AtendimentosScreen({ token }: Props) {
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [atendimentoSelecionado, setAtendimentoSelecionado] =
    useState<Atendimento | null>(null);

  // Busca os atendimentos cadastrados no backend
  async function carregarAtendimentos() {
    try {
      setCarregando(true);
      setErro("");

      const dados = await buscarAtendimentos(token);
      setAtendimentos(dados);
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
    carregarAtendimentos();
  }, [token]);

  // Pesquisa por queixa principal ou destino
  const atendimentosFiltrados = useMemo(() => {
    const termo = pesquisa.toLowerCase().trim();

    if (!termo) return atendimentos;

    return atendimentos.filter((atendimento) => {
      return (
        atendimento.queixaPrincipal?.toLowerCase().includes(termo) ||
        atendimento.destino?.toLowerCase().includes(termo) ||
        atendimento.localDescricao?.toLowerCase().includes(termo) ||
        atendimento.triagemClassificacao?.toLowerCase().includes(termo)
      );
    });
  }, [atendimentos, pesquisa]);

  // Formata a data e hora recebidas da API
  function formatarDataHora(data: string | null | undefined) {
    if (!data) return "Não informado";

    const dataValida = new Date(data);

    if (Number.isNaN(dataValida.getTime())) return data;

    return dataValida.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  // Define a cor da classificação da triagem
  function corClassificacao(classificacao: string | null) {
    const valor = classificacao?.toUpperCase() ?? "";

    if (
      valor.includes("EMERGÊNCIA") ||
      valor.includes("EMERGENCIA") ||
      valor.includes("IMEDIATO") ||
      valor.includes("VERMELHO")
    ) {
      return { fundo: "#FCE8E8", texto: "#C62828" };
    }

    if (
      valor.includes("MUITO URGENTE") ||
      valor.includes("URGENTE") ||
      valor.includes("LARANJA")
    ) {
      return { fundo: "#FFF0E1", texto: "#D66A13" };
    }

    if (valor.includes("POUCO URGENTE") || valor.includes("VERDE")) {
      return { fundo: "#E7F5EB", texto: "#25834A" };
    }

    if (valor.includes("AZUL") || valor.includes("NÃO URGENTE")) {
      return { fundo: "#E8F0FC", texto: "#2864B4" };
    }

    if (valor.includes("AMARELO")) {
      return { fundo: "#FFF8D9", texto: "#927000" };
    }

    return { fundo: "#EEEEEE", texto: "#555555" };
  }

  return (
    <View style={styles.container}>
      {/* Cabeçalho */}
      <View style={styles.cabecalho}>
        <View>
          <Text style={styles.titulo}>Atendimentos</Text>
          <Text style={styles.subtitulo}>
            Consulte os atendimentos registrados no sistema.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons
            name="clipboard-outline"
            size={20}
            color="#7A0A96"
          />
          <Text style={styles.contadorTexto}>
            {atendimentos.length}
          </Text>
        </View>
      </View>

      {/* Pesquisa */}
      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={20} color="#777" />

        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por queixa, destino ou classificação..."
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
          <Text style={styles.estadoTexto}>
            Carregando atendimentos...
          </Text>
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
            onPress={carregarAtendimentos}
          >
            <Text style={styles.botaoTentarTexto}>
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lista */}
      {!carregando && erro === "" && (
        <>
          {atendimentosFiltrados.length === 0 ? (
            <View style={styles.estadoContainer}>
              <Ionicons
                name="clipboard-outline"
                size={38}
                color="#999"
              />

              <Text style={styles.vazioTitulo}>
                {atendimentos.length === 0
                  ? "Nenhum atendimento cadastrado"
                  : "Nenhum resultado encontrado"}
              </Text>

              <Text style={styles.estadoTexto}>
                {atendimentos.length === 0
                  ? "Os atendimentos registrados aparecerão aqui."
                  : "Tente pesquisar usando outro termo."}
              </Text>
            </View>
          ) : (
            <View style={styles.tabelaContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  {/* Cabeçalho da tabela */}
                  <View style={styles.linhaCabecalho}>
                    <Text style={[styles.coluna, styles.colunaData]}>
                      Data e hora
                    </Text>

                    <Text style={[styles.coluna, styles.colunaProfissional]}>
                      Profissional ID
                    </Text>

                    <Text style={[styles.coluna, styles.colunaQueixa]}>
                      Queixa principal
                    </Text>

                    <Text style={[styles.coluna, styles.colunaClassificacao]}>
                      Classificação
                    </Text>

                    <Text style={[styles.coluna, styles.colunaDestino]}>
                      Destino
                    </Text>

                    <Text style={[styles.coluna, styles.colunaAcao]}>
                      Ação
                    </Text>
                  </View>

                  {/* Linhas da tabela */}
                  {atendimentosFiltrados.map((atendimento) => {
                    const cor = corClassificacao(
                      atendimento.triagemClassificacao
                    );

                    return (
                      <View key={atendimento.id} style={styles.linha}>
                        <Text style={[styles.celula, styles.colunaData]}>
                          {formatarDataHora(atendimento.dataHora)}
                        </Text>

                        <Text
                          style={[
                            styles.celula,
                            styles.colunaProfissional,
                          ]}
                        >
                          {atendimento.profissionalId ?? "Não informado"}
                        </Text>

                        <Text
                          style={[styles.celula, styles.colunaQueixa]}
                          numberOfLines={2}
                        >
                          {atendimento.queixaPrincipal || "Não informado"}
                        </Text>

                        <View style={styles.colunaClassificacao}>
                          <View
                            style={[
                              styles.etiqueta,
                              { backgroundColor: cor.fundo },
                            ]}
                          >
                            <Text
                              style={[
                                styles.etiquetaTexto,
                                { color: cor.texto },
                              ]}
                            >
                              {atendimento.triagemClassificacao ||
                                "Não informado"}
                            </Text>
                          </View>
                        </View>

                        <Text
                          style={[styles.celula, styles.colunaDestino]}
                          numberOfLines={2}
                        >
                          {atendimento.destino || "Não informado"}
                        </Text>

                        <View
                          style={[
                            styles.colunaAcao,
                            styles.acaoContainer,
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.botaoDetalhes}
                            onPress={() =>
                              setAtendimentoSelecionado(atendimento)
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
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}
        </>
      )}

      {/* Modal de detalhes */}
      <Modal
        visible={atendimentoSelecionado !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAtendimentoSelecionado(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View>
                <Text style={styles.modalTitulo}>
                  Dados do atendimento
                </Text>
                <Text style={styles.modalSubtitulo}>
                  Informações do registro
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setAtendimentoSelecionado(null)}
              >
                <Ionicons name="close" size={25} color="#555" />
              </TouchableOpacity>
            </View>

            {atendimentoSelecionado && (
              <ScrollView style={styles.modalConteudo}>
                <Detalhe
                  label="Data e hora"
                  valor={formatarDataHora(
                    atendimentoSelecionado.dataHora
                  )}
                />

                <Detalhe
                  label="Profissional responsável (ID)"
                  valor={String(
                    atendimentoSelecionado.profissionalId ?? ""
                  )}
                />

                <Detalhe
                  label="Queixa principal"
                  valor={atendimentoSelecionado.queixaPrincipal}
                />

                <Detalhe
                  label="Classificação da triagem"
                  valor={atendimentoSelecionado.triagemClassificacao}
                />

                <Detalhe
                  label="Destino"
                  valor={atendimentoSelecionado.destino}
                />

                <Detalhe
                  label="Local"
                  valor={atendimentoSelecionado.localDescricao}
                />

                <Detalhe
                  label="ID do prontuário"
                  valor={atendimentoSelecionado.prontuarioId}
                />

                <Detalhe
                  label="ID do atendimento"
                  valor={atendimentoSelecionado.id}
                />
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.botaoFechar}
              onPress={() => setAtendimentoSelecionado(null)}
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
  colunaData: {
    width: 155,
  },
  colunaProfissional: {
    width: 125,
  },
  colunaQueixa: {
    width: 210,
  },
  colunaClassificacao: {
    width: 165,
    paddingHorizontal: 13,
  },
  colunaDestino: {
    width: 180,
  },
  colunaAcao: {
    width: 125,
  },
  etiqueta: {
    alignSelf: "flex-start",
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  etiquetaTexto: {
    fontSize: 11,
    fontWeight: "700",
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