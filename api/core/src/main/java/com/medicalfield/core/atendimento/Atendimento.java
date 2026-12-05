
package com.medicalfield.core.atendimento;

import com.medicalfield.core.atendimento.DTO.AtendimentoRequest;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.hibernate.annotations.ColumnTransformer;

@Entity
@Table(name = "atendimento")
public class Atendimento {

    public Atendimento() {
    }

    @Id
    private UUID id;

    @Column(name = "prontuario_id")
    private UUID prontuarioId;

    @Column(name = "profissional_id")
    private Integer profissionalId;

    @Column(name = "data_hora")
    private OffsetDateTime dataHora;

    @Column(name = "local_descricao")
    private String localDescricao;

    private BigDecimal latitude;
    private BigDecimal longitude;

    @Column(name = "queixa_principal")
    private String queixaPrincipal;

    @Column(name = "pressao_sistolica")
    private Integer pressaoSistolica;

    @Column(name = "pressao_diastolica")
    private Integer pressaoDiastolica;

    @Column(name = "freq_cardiaca")
    private Integer freqCardiaca;

    @Column(name = "freq_respiratoria")
    private Integer freqRespiratoria;

    @Column(name = "saturacao_o2")
    private Integer saturacaoO2;

    private BigDecimal temperatura;
    private Integer glicemia;

    @Column(name = "glasgow_ocular")
    private Integer glasgowOcular;

    @Column(name = "glasgow_verbal")
    private Integer glasgowVerbal;

    @Column(name = "glasgow_motora")
    private Integer glasgowMotora;

    @Column(name = "triagem_protocolo")
    private String triagemProtocolo;

    @Column(name = "triagem_classificacao")
    private String triagemClassificacao;

    @Column(name = "medicamentos_administrados")
    @ColumnTransformer(
        read = "medicamentos_administrados::text",
        write = "?::jsonb"
    )
    private String medicamentosAdministrados;

    private String procedimentos;
    private String destino;

    // Sincronização
    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;

    @Column(name = "servidor_em")
    private OffsetDateTime servidorEm;

    private Integer versao;

    @Column(name = "deletado_em")
    private OffsetDateTime deletadoEm;

    // Construtor utilizado para criar um atendimento a partir da requisição
    public Atendimento(
        AtendimentoRequest r,
        Integer profissionalId,
        String medicamentosJson,
        OffsetDateTime atualizadoEm
    ) {
        this.id = r.id();
        this.prontuarioId = r.prontuarioId();
        this.profissionalId = profissionalId;
        this.dataHora = r.dataHora();
        this.localDescricao = r.localDescricao();
        this.latitude = r.latitude();
        this.longitude = r.longitude();
        this.queixaPrincipal = r.queixaPrincipal();
        this.pressaoSistolica = r.pressaoSistolica();
        this.pressaoDiastolica = r.pressaoDiastolica();
        this.freqCardiaca = r.freqCardiaca();
        this.freqRespiratoria = r.freqRespiratoria();
        this.saturacaoO2 = r.saturacaoO2();
        this.temperatura = r.temperatura();
        this.glicemia = r.glicemia();
        this.glasgowOcular = r.glasgowOcular();
        this.glasgowVerbal = r.glasgowVerbal();
        this.glasgowMotora = r.glasgowMotora();
        this.triagemProtocolo = r.triagemProtocolo();
        this.triagemClassificacao = r.triagemClassificacao();
        this.medicamentosAdministrados = medicamentosJson;
        this.procedimentos = r.procedimentos();
        this.destino = r.destino();
        this.atualizadoEm = atualizadoEm;
        this.servidorEm = OffsetDateTime.now();
        this.versao = 1;
    }

    // Atualiza os dados de um atendimento existente
    public void atualizarDe(
        AtendimentoRequest r,
        String medicamentosJson,
        OffsetDateTime atualizadoEm
    ) {
        this.dataHora = r.dataHora();
        this.localDescricao = r.localDescricao();
        this.latitude = r.latitude();
        this.longitude = r.longitude();
        this.queixaPrincipal = r.queixaPrincipal();
        this.pressaoSistolica = r.pressaoSistolica();
        this.pressaoDiastolica = r.pressaoDiastolica();
        this.freqCardiaca = r.freqCardiaca();
        this.freqRespiratoria = r.freqRespiratoria();
        this.saturacaoO2 = r.saturacaoO2();
        this.temperatura = r.temperatura();
        this.glicemia = r.glicemia();
        this.glasgowOcular = r.glasgowOcular();
        this.glasgowVerbal = r.glasgowVerbal();
        this.glasgowMotora = r.glasgowMotora();
        this.triagemProtocolo = r.triagemProtocolo();
        this.triagemClassificacao = r.triagemClassificacao();
        this.medicamentosAdministrados = medicamentosJson;
        this.procedimentos = r.procedimentos();
        this.destino = r.destino();
        this.atualizadoEm = atualizadoEm;
        this.servidorEm = OffsetDateTime.now();
        this.versao = this.versao + 1;
    }

    // Getters
    public UUID getId() {
        return id;
    }

    public UUID getProntuarioId() {
        return prontuarioId;
    }

    public Integer getProfissionalId() {
        return profissionalId;
    }

    public OffsetDateTime getDataHora() {
        return dataHora;
    }

    public String getLocalDescricao() {
        return localDescricao;
    }

    public BigDecimal getLatitude() {
        return latitude;
    }

    public BigDecimal getLongitude() {
        return longitude;
    }

    public String getQueixaPrincipal() {
        return queixaPrincipal;
    }

    public Integer getPressaoSistolica() {
        return pressaoSistolica;
    }

    public Integer getPressaoDiastolica() {
        return pressaoDiastolica;
    }

    public Integer getFreqCardiaca() {
        return freqCardiaca;
    }

    public Integer getFreqRespiratoria() {
        return freqRespiratoria;
    }

    public Integer getSaturacaoO2() {
        return saturacaoO2;
    }

    public BigDecimal getTemperatura() {
        return temperatura;
    }

    public Integer getGlicemia() {
        return glicemia;
    }

    public Integer getGlasgowOcular() {
        return glasgowOcular;
    }

    public Integer getGlasgowVerbal() {
        return glasgowVerbal;
    }

    public Integer getGlasgowMotora() {
        return glasgowMotora;
    }

    public String getTriagemProtocolo() {
        return triagemProtocolo;
    }

    public String getTriagemClassificacao() {
        return triagemClassificacao;
    }

    public String getMedicamentosAdministrados() {
        return medicamentosAdministrados;
    }

    public String getProcedimentos() {
        return procedimentos;
    }

    public String getDestino() {
        return destino;
    }

    public OffsetDateTime getAtualizadoEm() {
        return atualizadoEm;
    }

    public OffsetDateTime getServidorEm() {
        return servidorEm;
    }

    public Integer getVersao() {
        return versao;
    }

    public OffsetDateTime getDeletadoEm() {
        return deletadoEm;
    }
}
