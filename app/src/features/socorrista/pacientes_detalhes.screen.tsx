import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";

import { Profissional } from "../../services/auth_service";
import {
  buscarProntuarios,
  buscarAtendimentos,
  baixarFichaPdf,
  enviarFichaPorEmail,
  Prontuario,
  Atendimento,
} from "../../services/medicalfield_service";

import {
  PessoaLocal,
  ProntuarioLocal,
  buscarProntuarioPorPessoa,
  salvarProntuario,
  buscarAtendimentosLocais,
  salvarMedicamentoLocal,
} from "../../database";

import AtendimentoScreen from "../atendimento/atendimentos_screen";

type Props = {
  profissional: Profissional;
  token: string;
  paciente: PessoaLocal;
  modoOffline?: boolean;
  aoVoltar: () => void;
};

type ItemUsoContinuo = {
  nome: string;
  dose?: string;
  frequencia?: string;
};

type AtendimentoExibicao = Atendimento & {
  medicamentosAdministrados?: unknown;
};

function parseUsoContinuo(raw?: string | null): ItemUsoContinuo[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => ({
          nome: String(item?.nome ?? "").trim(),
          dose: item?.dose ? String(item.dose).trim() : "",
          frequencia: item?.frequencia ? String(item.frequencia).trim() : "",
        }))
        .filter((item) => item.nome.length > 0);
    }
  } catch {
    return raw
      .split(/[;\n]+/)
      .map((parte) => parte.trim())
      .filter(Boolean)
      .map((nome) => ({ nome, dose: "", frequencia: "" }));
  }
  return [];
}

function formatarDataHora(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR");
}

function formatarMedicamentosAdministrados(at: AtendimentoExibicao): string {
  const raw = at.medicamentosAdministrados ?? at.medicamentos;
  if (!raw) return "Nenhum informado";

  if (Array.isArray(raw)) {
    if (raw.length === 0) return "Nenhum informado";
    return raw
      .map((m: Record<string, unknown>) => {
        const medId = m?.medicamento_id ?? m?.medicamentoId ?? "-";
        const dose = m?.dose ?? "";
        const unidade = m?.unidade ?? "";
        const via = m?.via ? `via ${m.via}` : "";
        return [`Med #${medId}`, dose ? `${dose} ${unidade}`.trim() : "", via]
          .filter(Boolean)
          .join(" • ");
      })
      .join(" | ");
  }

  return String(raw);
}

export default function PacienteDetalhesScreen({
  profissional,
  token,
  paciente,
  modoOffline = false,
  aoVoltar,
}: Props) {
  const [carregando, setCarregando] = useState(true);
  const [telaAtendimento, setTelaAtendimento] = useState(false);

  const [prontuario, setProntuario] = useState<Prontuario | null>(null);
  const [prontuarioLocal, setProntuarioLocal] =
    useState<ProntuarioLocal | null>(null);
  const [atendimentos, setAtendimentos] = useState<AtendimentoExibicao[]>([]);
  const [itensUsoContinuo, setItensUsoContinuo] = useState<ItemUsoContinuo[]>(
    []
  );

  // Modal de cadastro rápido de medicamento estruturado no prontuário
  const [modalMedicamento, setModalMedicamento] = useState(false);
  const [nomeMed, setNomeMed] = useState("");
  const [principioAtivo, setPrincipioAtivo] = useState("");
  const [apresentacao, setApresentacao] = useState("");
  const [doseMed, setDoseMed] = useState("");
  const [frequenciaMed, setFrequenciaMed] = useState("");
  const [salvandoMed, setSalvandoMed] = useState(false);

  // Ações de PDF e E-mail
  const [acaoDocumentoId, setAcaoDocumentoId] = useState<string | null>(null);
  const [modalEmailAtendimentoId, setModalEmailAtendimentoId] = useState<
    string | null
  >(null);
  const [emailDestino, setEmailDestino] = useState(paciente.email || "");
  const [enviandoEmail, setEnviandoEmail] = useState(false);

  async function carregarDados() {
    try {
      setCarregando(true);

      const localPr = await buscarProntuarioPorPessoa(paciente.id);
      setProntuarioLocal(localPr);

      let prontuarioAtual: Prontuario | null = null;
      if (localPr) {
        prontuarioAtual = {
          id: localPr.id,
          pessoaId: localPr.pessoaId,
          tipoSanguineo: localPr.tipoSanguineo ?? null,
          alergias: localPr.alergias ?? null,
          condicoesCronicas: localPr.condicoesCronicas ?? null,
          usoContinuo: localPr.usoContinuo ?? null,
          observacoes: localPr.observacoes ?? null,
          atualizadoEm: localPr.atualizadoEm ?? null,
        };
      }

      const todosLocais = await buscarAtendimentosLocais();
      const idsProntuario = new Set<string>();
      if (localPr?.id) idsProntuario.add(localPr.id);

      let listaAtendimentos: AtendimentoExibicao[] = todosLocais
        .filter((item) => idsProntuario.has(item.prontuarioId))
        .map((item) => {
          const d = (item.dados || {}) as Record<string, any>;
          return {
            id: item.id,
            prontuarioId: item.prontuarioId,
            dataHora: d.dataHora ?? d.atualizadoEm ?? new Date().toISOString(),
            localDescricao: d.localDescricao ?? null,
            queixaPrincipal: d.queixaPrincipal ?? null,
            pressaoSistolica: d.pressaoSistolica ?? null,
            pressaoDiastolica: d.pressaoDiastolica ?? null,
            freqCardiaca: d.freqCardiaca ?? null,
            freqRespiratoria: d.freqRespiratoria ?? null,
            saturacaoO2: d.saturacaoO2 ?? null,
            temperatura: d.temperatura ?? null,
            glicemia: d.glicemia ?? null,
            glasgowOcular: d.glasgowOcular ?? null,
            glasgowVerbal: d.glasgowVerbal ?? null,
            glasgowMotora: d.glasgowMotora ?? null,
            triagemProtocolo: d.triagemProtocolo ?? null,
            triagemClassificacao: d.triagemClassificacao ?? null,
            medicamentos: Array.isArray(d.medicamentos) ? d.medicamentos : undefined,
            medicamentosAdministrados:
              d.medicamentosAdministrados ?? d.medicamentos ?? null,
            procedimentos: d.procedimentos ?? null,
            destino: d.destino ?? null,
            atualizadoEm: d.atualizadoEm ?? null,
          };
        });

      if (!modoOffline && token) {
        try {
          const todosPr = await buscarProntuarios(token);
          const prApi =
            todosPr.find((p) => p.pessoaId === paciente.id) ?? null;

          if (prApi) {
            prontuarioAtual = prApi;
            idsProntuario.add(prApi.id);
            await salvarProntuario(
              {
                id: prApi.id,
                pessoaId: prApi.pessoaId,
                tipoSanguineo: prApi.tipoSanguineo ?? null,
                alergias: prApi.alergias ?? null,
                condicoesCronicas: prApi.condicoesCronicas ?? null,
                usoContinuo: prApi.usoContinuo ?? null,
                observacoes: prApi.observacoes ?? null,
                atualizadoEm: prApi.atualizadoEm ?? new Date().toISOString(),
              },
              1
            );
          }

          const todosAtApi = await buscarAtendimentos(token);
          const atApi = todosAtApi.filter((a) =>
            idsProntuario.has(a.prontuarioId)
          );

          if (atApi.length > 0) {
            const mapa = new Map<string, AtendimentoExibicao>();
            for (const a of atApi) mapa.set(a.id, a);
            for (const a of listaAtendimentos) {
              if (!mapa.has(a.id)) mapa.set(a.id, a);
            }
            listaAtendimentos = Array.from(mapa.values());
          }
        } catch (erroApi) {
          console.warn(
            "Falha ao buscar detalhes na API. Usando dados locais:",
            erroApi
          );
        }
      }

      listaAtendimentos.sort((a, b) => {
        const ta = new Date(a.dataHora || 0).getTime();
        const tb = new Date(b.dataHora || 0).getTime();
        return tb - ta;
      });

      setProntuario(prontuarioAtual);
      setItensUsoContinuo(parseUsoContinuo(prontuarioAtual?.usoContinuo));
      setAtendimentos(listaAtendimentos);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, [paciente.id, token, modoOffline]);

  async function handleSalvarMedicamentoUsoContinuo() {
    if (!nomeMed.trim()) {
      Alert.alert("Atenção", "Informe o nome do medicamento.");
      return;
    }

    try {
      setSalvandoMed(true);

      const idGerado = -Math.floor(Date.now() % 1000000000);
      const nomeLimpo = nomeMed.trim();
      const principioLimpo = principioAtivo.trim() || null;
      const apresLimpa = apresentacao.trim() || null;

      await salvarMedicamentoLocal(
        {
          id: idGerado,
          nome: nomeLimpo,
          miligramagem: apresLimpa,
          principioAtivo: principioLimpo,
          apresentacao: apresLimpa,
          sincronizado: 0,
        },
        0
      );

      const atualizados: ItemUsoContinuo[] = [
        ...itensUsoContinuo,
        {
          nome: nomeLimpo,
          dose: doseMed.trim() || apresLimpa || "",
          frequencia: frequenciaMed.trim() || "",
        },
      ];

      setItensUsoContinuo(atualizados);

      if (prontuarioLocal) {
        const prontuarioAtualizado: ProntuarioLocal = {
          ...prontuarioLocal,
          usoContinuo: JSON.stringify(atualizados),
          atualizadoEm: new Date().toISOString(),
        };
        await salvarProntuario(
          prontuarioAtualizado,
          prontuarioLocal.sincronizado ?? 0
        );
        setProntuarioLocal(prontuarioAtualizado);
        setProntuario((prev) =>
          prev
            ? {
                ...prev,
                usoContinuo: prontuarioAtualizado.usoContinuo ?? null,
                atualizadoEm: prontuarioAtualizado.atualizadoEm ?? null,
              }
            : prev
        );
      }

      setNomeMed("");
      setPrincipioAtivo("");
      setApresentacao("");
      setDoseMed("");
      setFrequenciaMed("");
      setModalMedicamento(false);
    } catch (erro) {
      Alert.alert(
        "Erro ao salvar",
        erro instanceof Error
          ? erro.message
          : "Não foi possível salvar o medicamento."
      );
    } finally {
      setSalvandoMed(false);
    }
  }

  async function handleBaixarPdf(atendimentoId: string) {
    if (modoOffline) {
      Alert.alert(
        "Modo Offline",
        "A geração da ficha em PDF depende do serviço de documentos online."
      );
      return;
    }

    try {
      setAcaoDocumentoId(atendimentoId);
      await baixarFichaPdf(token, atendimentoId);
      Alert.alert(
        "PDF gerado",
        `Ficha ficha-${atendimentoId}.pdf baixada com sucesso.`
      );
    } catch (erro) {
      Alert.alert(
        "Erro ao gerar PDF",
        erro instanceof Error ? erro.message : "Falha ao baixar o PDF."
      );
    } finally {
      setAcaoDocumentoId(null);
    }
  }

  function abrirModalEmail(atendimentoId: string) {
    setEmailDestino(paciente.email || "");
    setModalEmailAtendimentoId(atendimentoId);
  }

  async function handleConfirmarEnvioEmail() {
    if (!modalEmailAtendimentoId) return;

    try {
      setEnviandoEmail(true);
      const res = await enviarFichaPorEmail(
        token,
        modalEmailAtendimentoId,
        emailDestino
      );
      setModalEmailAtendimentoId(null);
      Alert.alert(
        "E-mail enviado",
        `Ficha enviada com anexo para ${res.destinatario}.`
      );
    } catch (erro) {
      Alert.alert(
        "Erro ao enviar e-mail",
        erro instanceof Error ? erro.message : "Falha ao enviar e-mail."
      );
    } finally {
      setEnviandoEmail(false);
    }
  }

  if (telaAtendimento) {
    return (
      <AtendimentoScreen
        profissional={profissional}
        token={token}
        paciente={paciente}
        modoOffline={modoOffline}
        aoVoltar={() => {
          setTelaAtendimento(false);
          carregarDados();
        }}
      />
    );
  }

  if (carregando) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator size="large" color="#E27B1D" />
        <Text style={styles.textoCarregando}>
          Carregando detalhes do paciente...
        </Text>
      </View>
    );
  }

  const prontuarioEnviado = prontuarioLocal?.sincronizado === 1;

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <View>
          <Text style={styles.titulo}>MedicalField</Text>
          <Text style={styles.subtitulo}>Detalhes do paciente</Text>
        </View>

        <View style={styles.topoDireita}>
          <View
            style={[
              styles.badgeRede,
              modoOffline ? styles.badgeOffline : styles.badgeOnline,
            ]}
          >
            <Text
              style={[
                styles.textoBadgeRede,
                modoOffline ? styles.textoBadgeOffline : styles.textoBadgeOnline,
              ]}
            >
              {modoOffline ? "OFFLINE" : "ONLINE"}
            </Text>
          </View>

          <TouchableOpacity onPress={aoVoltar}>
            <Text style={styles.voltar}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.conteudo}
        contentContainerStyle={styles.conteudoInterno}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardPaciente}>
          <Text style={styles.nomePaciente}>{paciente.nome}</Text>
          <Text style={styles.infoPaciente}>
            CPF: {paciente.cpf || "Não informado"}
          </Text>
          <Text style={styles.infoPaciente}>
            Nascimento: {paciente.dataNascimento || "Não informado"}
          </Text>
          <Text style={styles.infoPaciente}>
            Sexo: {paciente.sexo || "Não informado"}
          </Text>
          <Text style={styles.infoPaciente}>
            Telefone: {paciente.telefone || "Não informado"}
          </Text>
          <Text style={styles.infoPaciente}>
            E-mail: {paciente.email || "Não informado"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.botaoNovoAtendimento}
          onPress={() => setTelaAtendimento(true)}
        >
          <Text style={styles.textoBotaoPrincipal}>
            + Novo atendimento de emergência
          </Text>
        </TouchableOpacity>

        <Text style={styles.tituloSecao}>Prontuário médico</Text>

        <View style={styles.cardSecao}>
          <Text
            style={[
              styles.statusSync,
              prontuarioEnviado ? styles.syncOk : styles.syncPendente,
            ]}
          >
            {prontuarioLocal
              ? prontuarioEnviado
                ? "Prontuário: Enviado ao servidor"
                : "Prontuário: Cadastrado local • Não enviado"
              : "Prontuário ainda não criado"}
          </Text>

          <Text style={styles.rotuloCampo}>Tipo sanguíneo</Text>
          <Text style={styles.valorCampo}>
            {prontuario?.tipoSanguineo || "Não informado"}
          </Text>

          <Text style={styles.rotuloCampo}>Alergias</Text>
          <Text style={styles.valorCampo}>
            {prontuario?.alergias || "Não informado"}
          </Text>

          <Text style={styles.rotuloCampo}>Condições crônicas</Text>
          <Text style={styles.valorCampo}>
            {prontuario?.condicoesCronicas || "Não informado"}
          </Text>

          <Text style={styles.rotuloCampo}>
            Medicamentos de uso contínuo (estruturados)
          </Text>
          {itensUsoContinuo.length === 0 ? (
            <Text style={styles.valorCampo}>
              {prontuario?.usoContinuo ||
                "Nenhum medicamento estruturado adicionado."}
            </Text>
          ) : (
            itensUsoContinuo.map((item, idx) => (
              <Text key={`${item.nome}-${idx}`} style={styles.itemListaMed}>
                - {item.nome}
                {item.dose ? ` (${item.dose})` : ""}
                {item.frequencia ? ` — ${item.frequencia}` : ""}
              </Text>
            ))
          )}

          <TouchableOpacity
            style={styles.botaoAdicionarMed}
            onPress={() => setModalMedicamento(true)}
          >
            <Text style={styles.textoBotaoAdicionarMed}>
              + Adicionar medicamento
            </Text>
          </TouchableOpacity>

          <Text style={styles.rotuloCampo}>Observações</Text>
          <Text style={styles.valorCampo}>
            {prontuario?.observacoes || "Não informado"}
          </Text>
        </View>

        <Text style={styles.tituloSecao}>Histórico de atendimentos</Text>

        {atendimentos.length === 0 ? (
          <View style={styles.cardSecao}>
            <Text style={styles.valorCampo}>
              Nenhum atendimento registrado para este paciente.
            </Text>
          </View>
        ) : (
          atendimentos.map((at, index) => {
            const pa =
              at.pressaoSistolica || at.pressaoDiastolica
                ? `${at.pressaoSistolica ?? "-"}/${at.pressaoDiastolica ?? "-"}`
                : "Não informado";

            const glasgow =
              at.glasgowOcular || at.glasgowVerbal || at.glasgowMotora
                ? `${
                    (at.glasgowOcular ?? 0) +
                    (at.glasgowVerbal ?? 0) +
                    (at.glasgowMotora ?? 0)
                  } (O${at.glasgowOcular ?? "-"} V${at.glasgowVerbal ?? "-"} M${
                    at.glasgowMotora ?? "-"
                  })`
                : "Não informado";

            return (
              <View key={at.id} style={styles.cardAtendimento}>
                <Text style={styles.tituloAtendimento}>
                  Atendimento {atendimentos.length - index}
                </Text>
                <Text style={styles.dataAtendimento}>
                  {formatarDataHora(at.dataHora)}
                </Text>

                <View style={styles.acoesFicha}>
                  <TouchableOpacity
                    style={[
                      styles.botaoPdf,
                      acaoDocumentoId === at.id && styles.botaoDesabilitado,
                    ]}
                    onPress={() => handleBaixarPdf(at.id)}
                    disabled={acaoDocumentoId === at.id}
                  >
                    <Text style={styles.textoBotaoPdf}>
                      {acaoDocumentoId === at.id ? "Gerando..." : "Baixar PDF"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.botaoEmail}
                    onPress={() => abrirModalEmail(at.id)}
                  >
                    <Text style={styles.textoBotaoEmail}>Enviar por e-mail</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.rotuloCampo}>Local / ocorrência</Text>
                <Text style={styles.valorCampo}>
                  {at.localDescricao || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Queixa principal</Text>
                <Text style={styles.valorCampo}>
                  {at.queixaPrincipal || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Pressão arterial</Text>
                <Text style={styles.valorCampo}>{pa}</Text>

                <Text style={styles.rotuloCampo}>Frequência cardíaca</Text>
                <Text style={styles.valorCampo}>
                  {at.freqCardiaca ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Frequência respiratória</Text>
                <Text style={styles.valorCampo}>
                  {at.freqRespiratoria ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Saturação</Text>
                <Text style={styles.valorCampo}>
                  {at.saturacaoO2 ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Temperatura</Text>
                <Text style={styles.valorCampo}>
                  {at.temperatura ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Glicemia</Text>
                <Text style={styles.valorCampo}>
                  {at.glicemia ?? "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Escala de Glasgow</Text>
                <Text style={styles.valorCampo}>{glasgow}</Text>

                <Text style={styles.rotuloCampo}>Protocolo de triagem</Text>
                <Text style={styles.valorCampo}>
                  {at.triagemProtocolo || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Classificação de risco</Text>
                <Text style={styles.valorCampo}>
                  {at.triagemClassificacao || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>
                  Medicamentos administrados
                </Text>
                <Text style={styles.valorCampo}>
                  {formatarMedicamentosAdministrados(at)}
                </Text>

                <Text style={styles.rotuloCampo}>Procedimentos</Text>
                <Text style={styles.valorCampo}>
                  {at.procedimentos || "Não informado"}
                </Text>

                <Text style={styles.rotuloCampo}>Destino</Text>
                <Text style={styles.valorCampo}>
                  {at.destino || "Não informado"}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal para adicionar medicamento de uso contínuo */}
      <Modal
        visible={modalMedicamento}
        transparent
        animationType="slide"
        onRequestClose={() => setModalMedicamento(false)}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modal}>
            <Text style={styles.tituloModal}>Adicionar medicamento</Text>

            <Text style={styles.labelModal}>Nome do medicamento *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Losartana"
              placeholderTextColor="#999"
              value={nomeMed}
              onChangeText={setNomeMed}
            />

            <Text style={styles.labelModal}>Princípio ativo</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: Losartana potássica"
              placeholderTextColor="#999"
              value={principioAtivo}
              onChangeText={setPrincipioAtivo}
            />

            <Text style={styles.labelModal}>Apresentação / Miligramagem</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 50 mg"
              placeholderTextColor="#999"
              value={apresentacao}
              onChangeText={setApresentacao}
            />

            <Text style={styles.labelModal}>Dose</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 1 comprimido"
              placeholderTextColor="#999"
              value={doseMed}
              onChangeText={setDoseMed}
            />

            <Text style={styles.labelModal}>Frequência</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex.: 12/12h"
              placeholderTextColor="#999"
              value={frequenciaMed}
              onChangeText={setFrequenciaMed}
            />

            <TouchableOpacity
              style={[
                styles.botaoPrincipal,
                salvandoMed && styles.botaoDesabilitado,
              ]}
              onPress={handleSalvarMedicamentoUsoContinuo}
              disabled={salvandoMed}
            >
              <Text style={styles.textoBotaoPrincipal}>
                {salvandoMed ? "Salvando..." : "Salvar medicamento"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoSecundario}
              onPress={() => setModalMedicamento(false)}
              disabled={salvandoMed}
            >
              <Text style={styles.textoSecundarioBotao}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal para enviar ficha por e-mail com PDF anexo */}
      <Modal
        visible={!!modalEmailAtendimentoId}
        transparent
        animationType="slide"
        onRequestClose={() => setModalEmailAtendimentoId(null)}
      >
        <View style={styles.fundoModal}>
          <View style={styles.modal}>
            <Text style={styles.tituloModal}>Enviar ficha por e-mail</Text>
            <Text style={styles.labelModal}>
              E-mail do destinatário (paciente ou familiar)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="exemplo@email.com"
              placeholderTextColor="#999"
              keyboardType="email-address"
              autoCapitalize="none"
              value={emailDestino}
              onChangeText={setEmailDestino}
            />

            <TouchableOpacity
              style={[
                styles.botaoPrincipal,
                enviandoEmail && styles.botaoDesabilitado,
              ]}
              onPress={handleConfirmarEnvioEmail}
              disabled={enviandoEmail}
            >
              <Text style={styles.textoBotaoPrincipal}>
                {enviandoEmail ? "Enviando..." : "Enviar com PDF anexo"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoSecundario}
              onPress={() => setModalEmailAtendimentoId(null)}
              disabled={enviandoEmail}
            >
              <Text style={styles.textoSecundarioBotao}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    padding: 25,
  },
  carregando: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
  },
  textoCarregando: {
    marginTop: 12,
    color: "#666",
  },
  topo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
    gap: 10,
  },
  topoDireita: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  titulo: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#E27B1D",
  },
  subtitulo: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  badgeRede: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeOffline: {
    backgroundColor: "#FFF7ED",
    borderColor: "#EA580C",
  },
  badgeOnline: {
    backgroundColor: "#F0FDF4",
    borderColor: "#16A34A",
  },
  textoBadgeRede: {
    fontSize: 12,
    fontWeight: "800",
  },
  textoBadgeOffline: {
    color: "#9A3412",
  },
  textoBadgeOnline: {
    color: "#166534",
  },
  voltar: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 15,
  },
  conteudo: {
    flex: 1,
  },
  conteudoInterno: {
    paddingBottom: 40,
    maxWidth: 900,
    width: "100%",
    alignSelf: "center",
  },
  cardPaciente: {
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 10,
    borderLeftWidth: 5,
    borderLeftColor: "#E27B1D",
    marginBottom: 18,
  },
  nomePaciente: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 8,
  },
  infoPaciente: {
    fontSize: 14,
    color: "#555",
    marginTop: 4,
  },
  botaoNovoAtendimento: {
    backgroundColor: "#E27B1D",
    padding: 15,
    borderRadius: 9,
    alignItems: "center",
    marginBottom: 10,
  },
  textoBotaoPrincipal: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  tituloSecao: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginTop: 22,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },
  cardSecao: {
    backgroundColor: "#FFF",
    padding: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },
  statusSync: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },
  syncOk: {
    color: "#1E8449",
  },
  syncPendente: {
    color: "#C0392B",
  },
  rotuloCampo: {
    fontSize: 12,
    color: "#777",
    marginTop: 10,
    fontWeight: "600",
  },
  valorCampo: {
    fontSize: 14,
    color: "#222",
    marginTop: 3,
  },
  itemListaMed: {
    fontSize: 14,
    color: "#222",
    marginTop: 4,
  },
  botaoAdicionarMed: {
    marginTop: 14,
    marginBottom: 6,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E27B1D",
    backgroundColor: "#FFF8F2",
    alignItems: "center",
  },
  textoBotaoAdicionarMed: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 14,
  },
  cardAtendimento: {
    backgroundColor: "#FFF",
    padding: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    marginBottom: 14,
  },
  tituloAtendimento: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#E27B1D",
  },
  dataAtendimento: {
    fontSize: 12,
    color: "#777",
    marginTop: 2,
  },
  acoesFicha: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    marginBottom: 8,
  },
  botaoPdf: {
    flex: 1,
    backgroundColor: "#2C3E50",
    padding: 11,
    borderRadius: 8,
    alignItems: "center",
  },
  textoBotaoPdf: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 13,
  },
  botaoEmail: {
    flex: 1,
    backgroundColor: "#FFF0E3",
    borderWidth: 1,
    borderColor: "#E27B1D",
    padding: 11,
    borderRadius: 8,
    alignItems: "center",
  },
  textoBotaoEmail: {
    color: "#E27B1D",
    fontWeight: "bold",
    fontSize: 13,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  fundoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 22,
  },
  tituloModal: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 10,
  },
  labelModal: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: "#222",
  },
  botaoPrincipal: {
    backgroundColor: "#E27B1D",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  botaoSecundario: {
    padding: 12,
    alignItems: "center",
    marginTop: 6,
  },
  textoSecundarioBotao: {
    color: "#777",
    fontWeight: "600",
  },
});
