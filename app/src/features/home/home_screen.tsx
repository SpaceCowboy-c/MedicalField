
import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import PessoasScreen from "../pessoa/Pessoa_screen";
import { Profissional } from "../../services/auth_service";
import MedicamentosScreen from "../medicamentos/medicamentos_screen";
import AtendimentosScreen from "../atendimento/atendimentos_screen";
import ProntuariosScreen from "../prontuario/prontuarios_screen";
import {
    buscarPessoas,
    buscarAtendimentos,
    buscarProntuarios,
    buscarMedicamentos,
    Atendimento,
} from "../../services/api_service";
import Navbar, { Aba } from "../../components/navbar";
import "./home_screen.css";

type Props = {
    profissional: Profissional;
    token: string;
    aoSair: () => void;
};

// Define a cor de cada classificação de risco
function obterClasseClassificacao(classificacao: string | null) {
    if (!classificacao) return "classificacao-padrao";

    const valor = classificacao
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .trim();

    if (
        valor.includes("VERMELHO") ||
        valor.includes("RED") ||
        valor.includes("IMEDIATO")
    ) {
        return "classificacao-vermelho";
    }

    if (
        valor.includes("LARANJA") ||
        valor.includes("ORANGE") ||
        valor.includes("MUITO URGENTE")
    ) {
        return "classificacao-laranja";
    }

    if (
        valor.includes("AMARELO") ||
        valor.includes("YELLOW") ||
        valor.includes("URGENTE")
    ) {
        return "classificacao-amarelo";
    }

    if (
        valor.includes("VERDE") ||
        valor.includes("GREEN") ||
        valor.includes("POUCO URGENTE")
    ) {
        return "classificacao-verde";
    }

    if (
        valor.includes("AZUL") ||
        valor.includes("BLUE") ||
        valor.includes("NAO URGENTE")
    ) {
        return "classificacao-azul";
    }

    return "classificacao-padrao";
}

// Formata a data para o padrão brasileiro
function formatarData(data: string) {
    if (!data) return "-";

    return new Date(data).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function HomeScreen({
    profissional,
    token,
    aoSair,
}: Props) {
    const [abaAtiva, setAbaAtiva] = useState<Aba>("home");

    const [totalPessoas, setTotalPessoas] = useState(0);
    const [totalAtendimentos, setTotalAtendimentos] = useState(0);
    const [totalProntuarios, setTotalProntuarios] = useState(0);
    const [totalMedicamentos, setTotalMedicamentos] = useState(0);

    const [ultimosAtendimentos, setUltimosAtendimentos] = useState<Atendimento[]>([]);

    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    // Carrega os indicadores e os últimos atendimentos
    useEffect(() => {
        async function carregarDados() {
            try {
                setCarregando(true);
                setErro("");

                const [
                    pessoas,
                    atendimentos,
                    prontuarios,
                    medicamentos,
                ] = await Promise.all([
                    buscarPessoas(token),
                    buscarAtendimentos(token),
                    buscarProntuarios(token),
                    buscarMedicamentos(token),
                ]);

                setTotalPessoas(pessoas.length);
                setTotalAtendimentos(atendimentos.length);
                setTotalProntuarios(prontuarios.length);
                setTotalMedicamentos(medicamentos.length);

                setUltimosAtendimentos(atendimentos.slice(0, 5));
            } catch (error) {
                console.error("Erro ao carregar dados:", error);

                setErro(
                    error instanceof Error
                        ? error.message
                        : "Não foi possível carregar os dados."
                );
            } finally {
                setCarregando(false);
            }
        }

        carregarDados();
    }, [token]);

    return (
        <div className="home-tela">
            <Navbar
                abaAtiva={abaAtiva}
                aoMudarAba={setAbaAtiva}
            />

            <main className="home-conteudo">

                {/* INÍCIO */}
                {abaAtiva === "home" && (
                    <>
                        <div className="home-cabecalho">
                            <div>
                                <h1>Portal Administrativo</h1>

                                <p>
                                    Bem-vindo(a), {profissional.nome}.
                                    {" "}Acompanhe as informações do sistema.
                                </p>
                            </div>
                        </div>

                        {erro && (
                            <div className="home-erro">
                                {erro}
                            </div>
                        )}

                        <section className="home-indicadores">
                            <div className="home-card">
                                <h3>Pessoas cadastradas</h3>
                                <strong>
                                    {carregando ? "..." : totalPessoas}
                                </strong>
                            </div>

                            <div className="home-card">
                                <h3>Atendimentos</h3>
                                <strong>
                                    {carregando ? "..." : totalAtendimentos}
                                </strong>
                            </div>

                            <div className="home-card">
                                <h3>Prontuários</h3>
                                <strong>
                                    {carregando ? "..." : totalProntuarios}
                                </strong>
                            </div>

                            <div className="home-card">
                                <h3>Medicamentos</h3>
                                <strong>
                                    {carregando ? "..." : totalMedicamentos}
                                </strong>
                            </div>
                        </section>

                        <section className="home-atendimentos">
                            <h2>Últimos atendimentos</h2>

                            {carregando ? (
                                <p className="home-carregando">
                                    Carregando atendimentos...
                                </p>
                            ) : (
                                <div className="home-tabela-container">
                                    <table className="home-tabela">
                                        <thead>
                                            <tr>
                                                <th>Data e hora</th>
                                                <th>Local</th>
                                                <th>Queixa principal</th>
                                                <th>Classificação</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {ultimosAtendimentos.length > 0 ? (
                                                ultimosAtendimentos.map((atendimento) => (
                                                    <tr key={atendimento.id}>
                                                        <td>
                                                            {formatarData(atendimento.dataHora)}
                                                        </td>

                                                        <td>
                                                            {atendimento.localDescricao || "Não informado"}
                                                        </td>

                                                        <td>
                                                            {atendimento.queixaPrincipal || "Não informado"}
                                                        </td>

                                                        <td>
                                                            <span
                                                                className={`classificacao ${obterClasseClassificacao(atendimento.triagemClassificacao)}`}
                                                            >
                                                                {atendimento.triagemClassificacao || "Não informado"}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={4} className="home-sem-dados">
                                                        Nenhum atendimento encontrado.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </>
                )}

                {/* PESSOAS */}
                {abaAtiva === "pessoas" && (
                    <section className="home-pagina">
                        <h1>Pessoas</h1>
                        <p>
                            Consulte as pessoas cadastradas no MedicalField.
                        </p>
                        <p className="home-em-construcao">
                            A listagem de pessoas será implementada nesta etapa.
                        </p>
                    </section>
                )}

               {abaAtiva === "atendimentos" && (
                <AtendimentosScreen token={token} />
)}

                {abaAtiva === "pessoas" && (
                    <PessoasScreen token={token} />
)}

                {abaAtiva === "prontuarios" && (
                    <ProntuariosScreen token={token} />
)}

               {abaAtiva === "medicamentos" && (
                     <MedicamentosScreen token={token} />
)}

                {abaAtiva === "perfil" && (
                    <section className="home-pagina">
                        <h1>Meu perfil</h1>

                        <div className="home-perfil">
                            <div className="home-perfil-dado">
                                <span>Nome</span>
                                <strong>{profissional.nome}</strong>
                            </div>

                            <div className="home-perfil-dado">
                                <span>Registro</span>
                                <strong>{profissional.registro}</strong>
                            </div>

                            <div className="home-perfil-dado">
                                <span>Perfil de acesso</span>
                                <strong>{profissional.perfil}</strong>
                            </div>
                        </div>

                        <button
                            className="home-botao-sair"
                            type="button"
                            onClick={aoSair}
                        >
                            <Ionicons name="log-out-outline" size={18} />
                            Sair do sistema
                        </button>
                    </section>
                )}
            </main>
        </div>
    );
}
