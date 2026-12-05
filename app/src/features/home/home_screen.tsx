
import { useState } from "react";
import { Profissional } from "../../services/auth_service";
import Navbar, { Aba } from "../../components/navbar";
import "./home_screen.css";

type Props = {
    profissional: Profissional;
    aoSair: () => void;
};

export default function HomeScreen({ profissional, aoSair }: Props) {
    const [abaAtiva, setAbaAtiva] = useState<Aba>("home");

    return (
        <div className="home-tela">

            {/* Conteúdo da aba selecionada */}
            <div className="home-conteudo">

                {abaAtiva === "home" && (
                    <>
                        <h1 className="home-titulo">Home</h1>

                        <p>Nome: {profissional.nome}</p>
                        <p>Perfil: {profissional.perfil}</p>
                        <p>Registro: {profissional.registro}</p>

                        <button
                            className="home-botao-sair"
                            onClick={aoSair}
                        >
                            Sair
                        </button>
                    </>
                )}

                {abaAtiva === "pacientes" && (
                    <h1 className="home-titulo">Pacientes</h1>
                )}

                {abaAtiva === "agenda" && (
                    <h1 className="home-titulo">Agenda</h1>
                )}

                {abaAtiva === "perfil" && (
                    <h1 className="home-titulo">Perfil</h1>
                )}

            </div>

            {/* Barra de navegação fixa embaixo */}
            <Navbar
                abaAtiva={abaAtiva}
                aoMudarAba={setAbaAtiva}
            />

        </div>
    );
}
