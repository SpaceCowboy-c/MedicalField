import { useState } from "react";
import { View, Text, Button, StyleSheet } from "react-native";
import { Profissional } from "../../services/auth_service";
import Navbar, { Aba } from "../../components/navbar"; // ajuste o caminho se necessário

type Props = {
    profissional: Profissional;
    aoSair: () => void;
};

export default function HomeScreen({ profissional, aoSair }: Props) {
    const [abaAtiva, setAbaAtiva] = useState<Aba>("home");

    return (
        <View style={styles.tela}>
            {/* Conteúdo da aba selecionada */}
            <View style={styles.conteudo}>
                {abaAtiva === "home" && (
                    <>
                        <Text style={styles.titulo}>Home</Text>
                        <Text>Nome: {profissional.nome}</Text>
                        <Text>Perfil: {profissional.perfil}</Text>
                        <Text>Registro: {profissional.registro}</Text>
                        <Button title="Sair" onPress={aoSair} />
                    </>
                )}

                {abaAtiva === "pacientes" && (
                    <Text style={styles.titulo}>Pacientes</Text>
                )}

                {abaAtiva === "agenda" && (
                    <Text style={styles.titulo}>Agenda</Text>
                )}

                {abaAtiva === "perfil" && (
                    <Text style={styles.titulo}>Perfil</Text>
                )}
            </View>

            {/* Barra de navegação fixa embaixo */}
            <Navbar abaAtiva={abaAtiva} aoMudarAba={setAbaAtiva} />
        </View>
    );
}

const styles = StyleSheet.create({
    tela: {
        flex: 1,
        backgroundColor: "#FFFFFF",
    },
    conteudo: {
        flex: 1,
        justifyContent: "center",
        padding: 24,
        gap: 12,
    },
    titulo: {
        fontSize: 28,
        fontWeight: "bold",
        textAlign: "center",
    },
});