
import { useState, useEffect } from "react";

import AuthScreen from "./src/features/auth/auth_screen";
import HomeScreen from "./src/features/home/home_screen";
import SocorristaScreen from "./src/features/socorrista/socorrista_screen";

import { Profissional } from "./src/services/auth_service";
import { iniciarBanco } from "./src/database";

export default function App() {
  const [profissional, setProfissional] = useState<Profissional | null>(null);
  const [token, setToken] = useState<string | null>(null);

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
    if (profissional.perfil === "ADMIN") {
      return (
        <HomeScreen
          profissional={profissional}
          token={token}
          aoSair={sair}
        />
      );
    }

    return (
      <SocorristaScreen
        profissional={profissional}
        token={token}
        aoSair={sair}
      />
    );
  }

  return (
    <AuthScreen
      aoLogar={(p, t) => {
        setProfissional(p);
        setToken(t);
      }}
    />
  );
}
