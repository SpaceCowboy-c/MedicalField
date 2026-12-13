import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import Navbar, { Aba } from "./navbar";
import HomeAdminScreen from "../features/home/home_screen";
import PessoasScreen from "../features/pessoa/admin_pessoa_screen";
import AtendimentosScreen from "../features/atendimento/admin_atendimentos_screen";
import ProntuariosScreen from "../features/prontuario/prontuarios_screen";
import AdminMedicamentosScreen from "../features/medicamentos/adminmedicamentos_screen";
import PerfilAdminScreen from "../features/perfil/admin_perfil_screen";
import { Profissional } from "../services/auth_service";

type Props = {
  profissional: Profissional;
  token: string;
  aoSair: () => void;
};

export default function AdminPortal({ profissional, token, aoSair }: Props) {
  const [abaAtiva, setAbaAtiva] = useState<Aba>("home");

  return (
    <View style={styles.tela}>
      <Navbar abaAtiva={abaAtiva} aoMudarAba={setAbaAtiva} />

      <ScrollView
        style={styles.areaConteudo}
        contentContainerStyle={styles.conteudoInterno}
        showsVerticalScrollIndicator={false}
      >
        {abaAtiva === "home" && (
          <HomeAdminScreen
            profissional={profissional}
            token={token}
            aoSair={aoSair}
          />
        )}
        {abaAtiva === "pessoas" && <PessoasScreen token={token} />}
        {abaAtiva === "atendimentos" && <AtendimentosScreen token={token} />}
        {abaAtiva === "prontuarios" && <ProntuariosScreen token={token} />}
        {abaAtiva === "medicamentos" && (
          <AdminMedicamentosScreen token={token} />
        )}
        {abaAtiva === "perfil" && (
          <PerfilAdminScreen profissional={profissional} aoSair={aoSair} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: "#F4F7FB",
  },
  areaConteudo: {
    flex: 1,
  },
  conteudoInterno: {
    flexGrow: 1,
  },
});