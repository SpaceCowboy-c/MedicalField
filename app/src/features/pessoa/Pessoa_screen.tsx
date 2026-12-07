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

import { Pessoa, buscarPessoas } from "../../services/api_service";

type Props = {
  token: string;
};

export default function PessoasScreen({ token }: Props) {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [pessoaSelecionada, setPessoaSelecionada] = useState<Pessoa | null>(
    null
  );

  // Busca as pessoas cadastradas no backend
  useEffect(() => {
    async function carregarPessoas() {
      try {
        setCarregando(true);
        setErro("");

        const dados = await buscarPessoas(token);
        setPessoas(dados);
      } catch (error) {
        setErro(
          error instanceof Error
            ? error.message
            : "Não foi possível carregar as pessoas."
        );
      } finally {
        setCarregando(false);
      }
    }

    carregarPessoas();
  }, [token]);

  // Filtra a lista pelo nome ou CPF
  const pessoasFiltradas = useMemo(() => {
    const termo = pesquisa.toLowerCase().trim();

    if (!termo) return pessoas;

    return pessoas.filter((pessoa) => {
      const nome = pessoa.nome?.toLowerCase() ?? "";
      const cpf = pessoa.cpf?.replace(/\D/g, "") ?? "";
      const pesquisaCpf = termo.replace(/\D/g, "");

      return (
        nome.includes(termo) ||
        (pesquisaCpf.length > 0 && cpf.includes(pesquisaCpf))
      );
    });
  }, [pessoas, pesquisa]);

  // Converte a data YYYY-MM-DD para DD/MM/YYYY
  function formatarData(data: string | null | undefined) {
    if (!data) return "Não informado";

    const partes = data.split("-");

    if (partes.length !== 3) return data;

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  return (
    <View style={styles.container}>
      {/* Cabeçalho */}
      <View style={styles.cabecalho}>
        <View>
          <Text style={styles.titulo}>Pessoas cadastradas</Text>
          <Text style={styles.subtitulo}>
            Consulte as pessoas registradas no sistema.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons name="people-outline" size={20} color="#7A0A96" />
          <Text style={styles.contadorTexto}>{pessoas.length}</Text>
        </View>
      </View>

      {/* Pesquisa */}
      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={20} color="#777" />

        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por nome ou CPF..."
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
          <Text style={styles.estadoTexto}>Carregando pessoas...</Text>
        </View>
      )}

      {/* Erro */}
      {!carregando && erro !== "" && (
        <View style={styles.estadoContainer}>
          <Ionicons name="alert-circle-outline" size={32} color="#D64545" />
          <Text style={styles.erroTexto}>{erro}</Text>

          <TouchableOpacity
            style={styles.botaoTentar}
            onPress={() => {
              setCarregando(true);
              setErro("");

              buscarPessoas(token)
                .then(setPessoas)
                .catch((error) =>
                  setErro(
                    error instanceof Error
                      ? error.message
                      : "Não foi possível carregar as pessoas."
                  )
                )
                .finally(() => setCarregando(false));
            }}
          >
            <Text style={styles.botaoTentarTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Lista */}
      {!carregando && erro === "" && (
        <>
          {pessoasFiltradas.length === 0 ? (
            <View style={styles.estadoContainer}>
              <Ionicons
                name="people-outline"
                size={38}
                color="#999"
              />
              <Text style={styles.vazioTitulo}>
                {pessoas.length === 0
                  ? "Nenhuma pessoa cadastrada"
                  : "Nenhum resultado encontrado"}
              </Text>
              <Text style={styles.estadoTexto}>
                {pessoas.length === 0
                  ? "As pessoas cadastradas aparecerão aqui."
                  : "Tente pesquisar usando outro nome ou CPF."}
              </Text>
            </View>
          ) : (
            <View style={styles.tabelaContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  {/* Cabeçalho da tabela */}
                  <View style={styles.linhaCabecalho}>
                    <Text style={[styles.coluna, styles.colunaNome]}>
                      Nome
                    </Text>
                    <Text style={[styles.coluna, styles.colunaCpf]}>
                      CPF
                    </Text>
                    <Text style={[styles.coluna, styles.colunaData]}>
                      Nascimento
                    </Text>
                    <Text style={[styles.coluna, styles.colunaTelefone]}>
                      Telefone
                    </Text>
                    <Text style={[styles.coluna, styles.colunaEmail]}>
                      E-mail
                    </Text>
                    <Text style={[styles.coluna, styles.colunaAcao]}>
                      Ação
                    </Text>
                  </View>

                  {/* Linhas da tabela */}
                  {pessoasFiltradas.map((pessoa) => (
                    <View key={pessoa.id} style={styles.linha}>
                      <Text
                        style={[styles.celula, styles.colunaNome]}
                        numberOfLines={1}
                      >
                        {pessoa.nome || "Não informado"}
                      </Text>

                      <Text style={[styles.celula, styles.colunaCpf]}>
                        {pessoa.cpf || "Não informado"}
                      </Text>

                      <Text style={[styles.celula, styles.colunaData]}>
                        {formatarData(pessoa.dataNascimento)}
                      </Text>

                      <Text style={[styles.celula, styles.colunaTelefone]}>
                        {pessoa.telefone || "Não informado"}
                      </Text>

                      <Text
                        style={[styles.celula, styles.colunaEmail]}
                        numberOfLines={1}
                      >
                        {pessoa.email || "Não informado"}
                      </Text>

                      <View style={[styles.colunaAcao, styles.acaoContainer]}>
                        <TouchableOpacity
                          style={styles.botaoDetalhes}
                          onPress={() => setPessoaSelecionada(pessoa)}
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

      {/* Modal com detalhes da pessoa */}
      <Modal
        visible={pessoaSelecionada !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPessoaSelecionada(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View>
                <Text style={styles.modalTitulo}>Dados da pessoa</Text>
                <Text style={styles.modalSubtitulo}>
                  Informações do cadastro
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setPessoaSelecionada(null)}
              >
                <Ionicons name="close" size={25} color="#555" />
              </TouchableOpacity>
            </View>

            {pessoaSelecionada && (
              <View style={styles.detalhes}>
                <Detalhe label="Nome completo" valor={pessoaSelecionada.nome} />
                <Detalhe label="CPF" valor={pessoaSelecionada.cpf} />
                <Detalhe
                  label="Data de nascimento"
                  valor={formatarData(pessoaSelecionada.dataNascimento)}
                />
                <Detalhe label="Sexo" valor={pessoaSelecionada.sexo} />
                <Detalhe label="Telefone" valor={pessoaSelecionada.telefone} />
                <Detalhe label="E-mail" valor={pessoaSelecionada.email} />
                <Detalhe label="Identificador" valor={pessoaSelecionada.id} />
              </View>
            )}

            <TouchableOpacity
              style={styles.botaoFechar}
              onPress={() => setPessoaSelecionada(null)}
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
  colunaNome: {
    width: 190,
  },
  colunaCpf: {
    width: 135,
  },
  colunaData: {
    width: 125,
  },
  colunaTelefone: {
    width: 140,
  },
  colunaEmail: {
    width: 220,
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
  detalhes: {
    gap: 15,
  },
  detalheItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEEE",
    paddingBottom: 10,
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
    marginTop: 24,
  },
  botaoFecharTexto: {
    color: "#FFF",
    fontWeight: "600",
  },
});