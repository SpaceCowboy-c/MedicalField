import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export type Aba = "home" | "pacientes" | "agenda" | "perfil";

type Props = {
    abaAtiva: Aba;
    aoMudarAba: (aba: Aba) => void;
};

const ITENS: { id: Aba; label: string; icone: keyof typeof Ionicons.glyphMap }[] = [
    { id: "home", label: "Início", icone: "home-outline" },
    { id: "pacientes", label: "Pacientes", icone: "people-outline" },
    { id: "agenda", label: "Agenda", icone: "calendar-outline" },
    { id: "perfil", label: "Perfil", icone: "person-outline" },
];

export default function Navbar({ abaAtiva, aoMudarAba }: Props) {
    return (
        <View style={styles.navbar}>
            {ITENS.map((item) => {
                const ativo = abaAtiva === item.id;
                const cor = ativo ? "#1D63ED" : "#9CA3AF";

                return (
                    <TouchableOpacity
                        key={item.id}
                        style={styles.botao}
                        onPress={() => aoMudarAba(item.id)}
                    >
                        <Ionicons name={item.icone} size={24} color={cor} />
                        <Text style={[styles.label, { color: cor }]}>
                            {item.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    navbar: {
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        borderTopWidth: 1,
        borderTopColor: "#E5E7EB",
        paddingVertical: 10,
        paddingBottom: 20, 
    },
    botao: {
        alignItems: "center",
        gap: 4,
    },
    label: {
        fontSize: 12,
        fontWeight: "600",
    },
});