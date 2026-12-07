
import { Ionicons } from "@expo/vector-icons";
import "./navbar.css";

export type Aba =
    | "home"
    | "pessoas"
    | "atendimentos"
    | "prontuarios"
    | "medicamentos"
    | "perfil";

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
    { id: "pessoas", label: "Pessoas", icone: "people-outline" },
    { id: "atendimentos", label: "Atendimentos", icone: "clipboard-outline" },
    { id: "prontuarios", label: "Prontuários", icone: "document-text-outline" },
    { id: "medicamentos", label: "Medicamentos", icone: "medkit-outline" },
    { id: "perfil", label: "Perfil", icone: "person-circle-outline" },
];

export default function Navbar({ abaAtiva, aoMudarAba }: Props) {
    return (
        <header className="navbar">
            <div className="navbar-marca">
                <div className="navbar-logo">
                    <Ionicons name="medical" size={23} color="#FFFFFF" />
                </div>

                <div className="navbar-marca-texto">
                    <strong>MedicalField</strong>
                    <span>Portal Administrativo</span>
                </div>
            </div>

            <nav className="navbar-itens">
                {ITENS.map((item) => {
                    const ativo = abaAtiva === item.id;
                    const cor = ativo ? "#1D63ED" : "#6B7280";

                    return (
                        <button
                            key={item.id}
                            className={`navbar-botao ${ativo ? "ativo" : ""}`}
                            onClick={() => aoMudarAba(item.id)}
                            type="button"
                            aria-current={ativo ? "page" : undefined}
                        >
                            <Ionicons
                                name={item.icone}
                                size={20}
                                color={cor}
                            />

                            <span style={{ color: cor }}>
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </nav>
        </header>
    );
}
