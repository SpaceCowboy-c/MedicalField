import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Profissional } from "../../services/auth_service";

type Props = {
  profissional: Profissional;
  aoSair: () => void;
};

export default function AdminPerfilScreen({ profissional, aoSair }: Props) {
  const extra = profissional as unknown as Record<string, unknown>;
  const identificador =
    (typeof extra.email === "string" && extra.email.trim()) ||
    profissional.id ||
    "Não informado";

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.titulo}>Perfil do administrador</Text>
        <Text style={styles.subtitulo}>
          Informações da sessão ativa no Portal Administrativo.
        </Text>

        <View style={styles.grade}>
          <View style={styles.dadoBox}>
            <Text style={styles.dadoLabel}>Nome</Text>
            <Text style={styles.dadoValor}>
              {profissional.nome || "Não informado"}
            </Text>
          </View>

          <View style={styles.dadoBox}>
            <Text style={styles.dadoLabel}>Perfil de acesso</Text>
            <Text style={styles.dadoValor}>{profissional.perfil || "ADMIN"}</Text>
          </View>

          <View style={styles.dadoBox}>
            <Text style={styles.dadoLabel}>Identificador / E-mail</Text>
            <Text style={styles.dadoValor}>{identificador}</Text>
          </View>

          <View style={styles.dadoBox}>
            <Text style={styles.dadoLabel}>Registro / Matrícula</Text>
            <Text style={styles.dadoValor}>
              {profissional.registro || "Não informado"}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.botaoSair} onPress={aoSair}>
          <Ionicons name="log-out-outline" size={24} color="#FFFFFF" />
          <Text style={styles.textoBotaoSair}>Terminar sessão</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 32,
    backgroundColor: "#F4F7FB",
    alignItems: "center",
  },
  card: {
    maxWidth: 900,
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 18,
    padding: 36,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  titulo: {
    fontSize: 32,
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
  grade: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
    marginTop: 30,
    marginBottom: 32,
    width: "100%",
  },
  dadoBox: {
    flex: 1,
    minWidth: 260,
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dadoLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 10,
    textAlign: "center",
    textTransform: "uppercase",
  },
  dadoValor: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
  },
  botaoSair: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#DC2626",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  textoBotaoSair: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
});