import { useState, useEffect } from "react";

import AuthScreen from "./src/features/auth/auth_screen";
import AdminPortal from "./src/components/admin_portal";
import SocorristaHubScreen from "./src/features/socorrista/socorrista_hub_screen";

import { Profissional } from "./src/services/auth_service";
import { iniciarBanco } from "./src/database";

export default function App() {
  const [profissional, setProfissional] = useState<Profissional | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [sessaoId, setSessaoId] = useState(0);

  useEffect(() => {
    async function prepararBanco() {
      try {
        await iniciarBanco();
        console.log("Banco local iniciado com sucesso.");
      } catch (erro) {
        console.error("Erro ao iniciar banco local:", erro);
      }
    }

    prepararBanco();
  }, []);

  function sair() {
    setProfissional(null);
    setToken(null);
  }

  if (profissional && token) {
    const idProfissional = String(profissional.id ?? sessaoId);

    if (profissional.perfil === "ADMIN") {
      return (
        <AdminPortal
          key={`admin-${idProfissional}-${sessaoId}`}
          profissional={profissional}
          token={token}
          aoSair={sair}
        />
      );
    }

    return (
      <SocorristaHubScreen
        key={`socorrista-${idProfissional}-${sessaoId}`}
        profissional={profissional}
        token={token}
        aoVoltar={sair}
      />
    );
  }

  return (
    <AuthScreen
      aoLogar={(p, t) => {
        setProfissional(p);
        setToken(t);
        setSessaoId((prev) => prev + 1);
      }}
    />
  );
}