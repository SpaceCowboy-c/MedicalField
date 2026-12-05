
import { Ionicons } from "@expo/vector-icons";
import "./navbar.css";

export type Aba = "home" | "pacientes" | "agenda" | "perfil";

type Props = {
    abaAtiva: Aba;
    aoMudarAba: (aba: Aba) => void;
};

const ITENS: {
    id: Aba;
    label: string;
    icone: keyof typeof Ionicons.glyphMap;
}[] = [
    { id: "home", label: "Início", icone: "home-outline" },
    { id: "pacientes", label: "Pacientes", icone: "people-outline" },
    { id: "agenda", label: "Agenda", icone: "calendar-outline" },
    { id: "perfil", label: "Perfil", icone: "person-outline" },
];

export default function Navbar({ abaAtiva, aoMudarAba }: Props) {
    return (
        <nav className="navbar">
            <div className="navbar-itens">
                {ITENS.map((item) => {
                    const ativo = abaAtiva === item.id;
                    const cor = ativo ? "#1D63ED" : "#9CA3AF";

                    return (
                        <button
                            key={item.id}
                            className={`navbar-botao ${ativo ? "ativo" : ""}`}
                            onClick={() => aoMudarAba(item.id)}
                            type="button"
                        >
                            <Ionicons
                                name={item.icone}
                                size={22}
                                color={cor}
                            />

                            <span style={{ color: cor }}>
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
