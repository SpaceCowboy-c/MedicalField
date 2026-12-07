
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Profissional } from "../../services/auth_service";

type Props = {
  profissional: Profissional;
  token: string;
  aoSair: () => void;
};

export default function SocorristaScreen({
  profissional,
  token,
  aoSair,
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>MedicalField</Text>

      <Text style={styles.subtitulo}>
        Portal do Socorrista
      </Text>

      <Text style={styles.nome}>
        Olá, {profissional.nome}
      </Text>

      <Text style={styles.texto}>
        Sua interface de atendimento será construída aqui.
      </Text>

      <TouchableOpacity style={styles.botao} onPress={aoSair}>
        <Text style={styles.botaoTexto}>Sair da conta</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
    backgroundColor: "#F7F8FA",
  },
  titulo: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#E27B1D",
  },
  subtitulo: {
    fontSize: 18,
    color: "#555",
    marginTop: 8,
  },
  nome: {
    fontSize: 20,
    fontWeight: "600",
    marginTop: 35,
    color: "#222",
  },
  texto: {
    fontSize: 14,
    color: "#777",
    marginTop: 10,
  },
  botao: {
    backgroundColor: "#E27B1D",
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 30,
  },
  botaoTexto: {
    color: "#FFF",
    fontWeight: "600",
  },
});
