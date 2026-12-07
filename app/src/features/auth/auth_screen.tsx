
import { useState, type FormEvent } from "react";
import { login, AuthError, type Profissional } from "../../services/auth_service";
import "./auth_screen.css";

type Props = {
    aoLogar: (profissional: Profissional, token: string) => void;
};

type PerfilAcesso = "ADMIN" | "SOCORRISTA";

export default function AuthScreen({ aoLogar }: Props) {
    const [perfilSelecionado, setPerfilSelecionado] =
        useState<PerfilAcesso>("ADMIN");

    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    async function entrar(e: FormEvent) {
        e.preventDefault();
        setErro("");
        setCarregando(true);

        try {
            const resposta = await login(email, senha);

            // Confere se o perfil corresponde ao acesso selecionado.
            if (resposta.profissional.perfil !== perfilSelecionado) {
                setErro(
                    "Este usuário não possui acesso a esta área."
                );
                return;
            }

            aoLogar(resposta.profissional, resposta.token);

        } catch (err) {
            setErro(
                err instanceof AuthError
                    ? err.message
                    : "Erro inesperado"
            );
        } finally {
            setCarregando(false);
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-card">

                <div className="auth-header-wrapper">
                    <div className="auth-header">
                        <h1 className="auth-titulo">MedicalField</h1>
                        <p className="auth-subtitulo">
                            Sistema de Atendimento Médico de Emergência
                        </p>
                    </div>

                    <svg
                        className="auth-onda-topo"
                        viewBox="0 0 1440 320"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            fill="#1E90FF"
                            d="M0,160 C360,300 1080,20 1440,160 L1440,0 L0,0 Z"
                        />
                    </svg>
                </div>

                <form className="auth-formulario" onSubmit={entrar}>

                    <h3 className="auth-acesso-titulo">
                        Selecione o tipo de acesso
                    </h3>

                    <div className="auth-perfis">

                        <button
                            type="button"
                            className={`auth-perfil ${
                                perfilSelecionado === "ADMIN"
                                    ? "auth-perfil-ativo"
                                    : ""
                            }`}
                            onClick={() => {
                                setPerfilSelecionado("ADMIN");
                                setErro("");
                            }}
                        >
                            <span className="auth-perfil-icone">
                                <i className="fas fa-desktop" />
                            </span>

                            <strong>Administrativo</strong>
                            <small>Médico e Enfermagem</small>
                        </button>

                        <button
                            type="button"
                            className={`auth-perfil ${
                                perfilSelecionado === "SOCORRISTA"
                                    ? "auth-perfil-ativo"
                                    : ""
                            }`}
                            onClick={() => {
                                setPerfilSelecionado("SOCORRISTA");
                                setErro("");
                            }}
                        >
                            <span className="auth-perfil-icone">
                                <i className="fas fa-ambulance" />
                            </span>

                            <strong>Socorrista</strong>
                            <small>Equipe de resgate</small>
                        </button>

                    </div>

                    <div className="auth-campo-grupo">
                        <label htmlFor="email" className="auth-label">
                            Email
                        </label>

                        <input
                            id="email"
                            type="email"
                            className="auth-campo"
                            placeholder="seu@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            required
                        />
                    </div>

                    <div className="auth-campo-grupo">
                        <label htmlFor="senha" className="auth-label">
                            Senha
                        </label>

                        <div className="auth-senha-wrapper">
                            <input
                                id="senha"
                                type={mostrarSenha ? "text" : "password"}
                                className="auth-campo auth-campo-senha"
                                placeholder="Digite sua senha"
                                value={senha}
                                onChange={(e) => setSenha(e.target.value)}
                                autoComplete="current-password"
                                required
                            />

                            <button
                                type="button"
                                className="auth-toggle-senha"
                                onClick={() =>
                                    setMostrarSenha((prev) => !prev)
                                }
                            >
                                {mostrarSenha ? "Ocultar" : "Mostrar"}
                            </button>
                        </div>
                    </div>

                    {erro && (
                        <div className="auth-erro" role="alert">
                            {erro}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="auth-botao"
                        disabled={carregando}
                    >
                        {carregando ? (
                            <span
                                className="auth-spinner"
                                aria-label="Carregando..."
                            />
                        ) : (
                            "Entrar"
                        )}
                    </button>

                </form>
            </div>

            <svg
                className="auth-onda-fundo"
                viewBox="0 0 1440 320"
                preserveAspectRatio="none"
                aria-hidden="true"
            >
                <path
                    fill="#1E90FF"
                    fillOpacity="0.15"
                    d="M0,192 C360,64 1080,300 1440,160 L1440,320 L0,320 Z"
                />

                <path
                    fill="#1E90FF"
                    fillOpacity="0.9"
                    d="M0,224 C420,120 1020,320 1440,200 L1440,320 L0,320 Z"
                />
            </svg>
        </div>
    );
}
