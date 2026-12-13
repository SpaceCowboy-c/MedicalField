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

export default function AdminPessoaScreen({ token }: Props) {
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [pessoaSelecionada, setPessoaSelecionada] = useState<Pessoa | null>(
    null
  );

  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const [listaPessoas, listaProntuarios] = await Promise.all([
        buscarPessoas(token),
        buscarProntuarios(token).catch(() => [] as Prontuario[]),
      ]);

      setPessoas(Array.isArray(listaPessoas) ? listaPessoas : []);
      setProntuarios(Array.isArray(listaProntuarios) ? listaProntuarios : []);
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

  useEffect(() => {
    carregarDados();
  }, [token]);

  const prontuarioPorPessoa = useMemo(() => {
    const mapa = new Map<string, Prontuario>();
    for (const pr of prontuarios) {
      mapa.set(pr.pessoaId, pr);
    }
    return mapa;
  }, [prontuarios]);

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

  function formatarData(data: string | null | undefined) {
    if (!data) return "Não informado";
    const partes = data.split("-");
    if (partes.length !== 3) return data;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  const prontuarioSelecionado = pessoaSelecionada
    ? prontuarioPorPessoa.get(pessoaSelecionada.id)
    : undefined;

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.titulo}>Pessoas cadastradas</Text>
          <Text style={styles.subtitulo}>
            Consulte as pessoas registadas e os respetivos dados clínicos.
          </Text>
        </View>

        <View style={styles.contador}>
          <Ionicons name="people-outline" size={26} color="#1D4ED8" />
          <Text style={styles.contadorTexto}>{pessoas.length}</Text>
        </View>
      </View>

      <View style={styles.pesquisaContainer}>
        <Ionicons name="search-outline" size={24} color="#4B5563" />

        <TextInput
          style={styles.inputPesquisa}
          placeholder="Pesquisar por nome ou CPF..."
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
          <Text style={styles.estadoTexto}>A carregar pessoas...</Text>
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

      {!carregando && erro === "" && (
        <>
          {pessoasFiltradas.length === 0 ? (
            <View style={styles.estadoContainer}>
              <Ionicons name="people-outline" size={52} color="#6B7280" />
              <Text style={styles.vazioTitulo}>
                {pessoas.length === 0
                  ? "Nenhuma pessoa cadastrada"
                  : "Nenhum resultado encontrado"}
              </Text>
              <Text style={styles.estadoTexto}>
                {pessoas.length === 0
                  ? "As pessoas registadas aparecerão aqui."
                  : "Tente pesquisar com outro nome ou CPF."}
              </Text>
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
                    <Text style={[styles.coluna, styles.colunaNome]}>Nome</Text>
                    <Text style={[styles.coluna, styles.colunaCpf]}>CPF</Text>
                    <Text style={[styles.coluna, styles.colunaData]}>
                      Nascimento
                    </Text>
                    <Text style={[styles.coluna, styles.colunaTelefone]}>
                      Telefone
                    </Text>
                    <Text style={[styles.coluna, styles.colunaEmail]}>
                      E-mail
                    </Text>
                    <Text style={[styles.coluna, styles.colunaAcao]}>Ação</Text>
                  </View>

                  {pessoasFiltradas.map((pessoa) => (
                    <View key={pessoa.id} style={styles.linha}>
                      <Text
                        style={[styles.celula, styles.colunaNome, styles.negrito]}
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
                            size={20}
                            color="#FFFFFF"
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

      <Modal
        visible={pessoaSelecionada !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPessoaSelecionada(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>
            <View style={styles.modalCabecalho}>
              <View style={styles.modalCabecalhoTexto}>
                <Text style={styles.modalTitulo}>Dados da pessoa</Text>
                <Text style={styles.modalSubtitulo}>
                  Cadastro e resumo do prontuário
                </Text>
              </View>

              <TouchableOpacity onPress={() => setPessoaSelecionada(null)}>
                <Ionicons name="close" size={30} color="#374151" />
              </TouchableOpacity>
            </View>

            {pessoaSelecionada && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.detalhes}>
                  <Detalhe
                    label="Nome completo"
                    valor={pessoaSelecionada.nome}
                  />
                  <Detalhe label="CPF" valor={pessoaSelecionada.cpf} />
                  <Detalhe
                    label="Data de nascimento"
                    valor={formatarData(pessoaSelecionada.dataNascimento)}
                  />
                  <Detalhe label="Sexo" valor={pessoaSelecionada.sexo} />
                  <Detalhe
                    label="Telefone"
                    valor={pessoaSelecionada.telefone}
                  />
                  <Detalhe label="E-mail" valor={pessoaSelecionada.email} />
                  <Detalhe
                    label="Tipo sanguíneo"
                    valor={prontuarioSelecionado?.tipoSanguineo}
                  />
                  <Detalhe
                    label="Alergias"
                    valor={prontuarioSelecionado?.alergias}
                  />
                  <Detalhe
                    label="Condições crónicas"
                    valor={prontuarioSelecionado?.condicoesCronicas}
                  />
                  <Detalhe label="Identificador" valor={pessoaSelecionada.id} />
                </View>
              </ScrollView>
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
  tabelaInterna: { flex: 1, minWidth: 1070 },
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
  colunaNome: { flex: 1, minWidth: 220 },
  colunaCpf: { flex: 1, minWidth: 150 },
  colunaData: { flex: 1, minWidth: 140 },
  colunaTelefone: { flex: 1, minWidth: 160 },
  colunaEmail: { flex: 1, minWidth: 250 },
  colunaAcao: { flex: 1, minWidth: 150 },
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
    color: "#111827",
    fontSize: 25,
    fontWeight: "800",
    textAlign: "center",
  },
  modalSubtitulo: {
    color: "#4B5563",
    fontSize: 16,
    marginTop: 6,
    textAlign: "center",
  },
  detalhes: { gap: 16 },
  detalheItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#EDF0F3",
    paddingBottom: 14,
    alignItems: "center",
  },
  detalheLabel: {
    color: "#6B7280",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 5,
    textAlign: "center",
    textTransform: "uppercase",
  },
  detalheValor: {
    color: "#111827",
    fontSize: 18,
    fontWeight: "600",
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