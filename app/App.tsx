
import { useState } from "react";
import AuthScreen from "./src/features/auth/auth_screen";
import HomeScreen from "./src/features/home/home_screen";
import SocorristaScreen from "./src/features/socorrista/socorrista_screen";
import { Profissional } from "./src/services/auth_service";
import { useEffect } from "react";
import { iniciarBanco } from "./src/database";

export default function App() {
  const [profissional, setProfissional] = useState<Profissional | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
  iniciarBanco().catch((erro) => {
    console.error("Erro ao inicializar banco local:", erro);
  });
}, []);


  function sair() {
    setProfissional(null);
    setToken(null);
  }

  // Se estiver autenticado, verifica o perfil.
  if (profissional && token) {
    // Portal administrativo
    if (profissional.perfil === "ADMIN") {
      return (
        <HomeScreen
          profissional={profissional}
          token={token}
          aoSair={sair}
        />
      );
    }

    // Interface do socorrista
    return (
      <SocorristaScreen
        profissional={profissional}
        token={token}
        aoSair={sair}
      />
    );
  }

  // Tela de login
  return (
    <AuthScreen
      aoLogar={(p, t) => {
        setProfissional(p);
        setToken(t);
      }}
    />
  );
}
