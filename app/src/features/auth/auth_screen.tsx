import { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { login, AuthError, Profissional } from "../../services/auth_service";

type Props = {
    aoLogar: (profissional: Profissional, token: string) => void;
};

export default function AuthScreen({ aoLogar }: Props) {
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    async function entrar() {
        setErro("");
        setCarregando(true);
        try {
            const resposta = await login(email, senha);
            aoLogar(resposta.profissional, resposta.token);
        } catch (e) {
            setErro(e instanceof AuthError ? e.message : "Erro inesperado");
        } finally {
            setCarregando(false);
        }
    }

    return (
        <View style={styles.container}>
            {/* Header ondulado no topo */}
            <View>
                <View style={styles.header}>
                    <Text style={styles.titulo}>MedicalField</Text>
                </View>
                <Svg
                    height={70}
                    width="100%"
                    viewBox="0 0 1440 320"
                    preserveAspectRatio="none"
                    style={styles.ondaTopo}
                >
                    <Path
                        fill="#1E90FF"
                        d="M0,160 C360,300 1080,20 1440,160 L1440,0 L0,0 Z"
                    />
                </Svg>
            </View>

            {/* Campos de login */}
            <View style={styles.formulario}>
                <TextInput
                    style={styles.campo}
                    placeholder="Email"
                    placeholderTextColor="#9CA3AF"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                />

                <TextInput
                    style={styles.campo}
                    placeholder="Senha"
                    placeholderTextColor="#9CA3AF"
                    value={senha}
                    onChangeText={setSenha}
                    secureTextEntry
                />

                {erro !== "" && <Text style={styles.erro}>{erro}</Text>}

                <TouchableOpacity
                    style={styles.botao}
                    onPress={entrar}
                    disabled={carregando}
                    activeOpacity={0.85}
                >
                    {carregando ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <Text style={styles.textoBotao}>Entrar</Text>
                    )}
                </TouchableOpacity>
            </View>

            {/* Onda na parte inferior */}
            <Svg
                height={100}
                width="100%"
                viewBox="0 0 1440 320"
                preserveAspectRatio="none"
            >
                <Path
                    fill="#1E90FF"
                    d="M0,160 C360,20 1080,300 1440,160 L1440,320 L0,320 Z"
                />
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#FFFFFF",
        justifyContent: "space-between",
    },
    header: {
        backgroundColor: "#1E90FF",
        paddingTop: 75,
        paddingBottom: 20,
        alignItems: "center",
    },
    ondaTopo: {
        marginTop: -1,
    },
    titulo: {
        fontSize: 32,
        fontWeight: "bold",
        color: "#FFFFFF",
    },
    formulario: {
        paddingHorizontal: 28,
        gap: 16,
    },
    campo: {
        backgroundColor: "#F3F4F6",
        borderRadius: 30,
        paddingVertical: 14,
        paddingHorizontal: 20,
        fontSize: 16,
        color: "#1F2937",
    },
    botao: {
        backgroundColor: "#1E90FF",
        borderRadius: 30,
        paddingVertical: 15,
        alignItems: "center",
        marginTop: 8,
    },
    textoBotao: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "bold",
    },
    erro: {
        color: "#DC2626",
        textAlign: "center",
        fontSize: 14,
    },
});