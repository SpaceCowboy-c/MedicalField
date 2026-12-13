package com.medicalfield.core.medicamento;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "medicamento")
public class Medicamento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    private String nome;

    @Column(name = "principio_ativo")
    private String principioAtivo;

    private String apresentacao;

    @Column(name = "dose_maxima_dia_mg")
    private BigDecimal doseMaximaDiaMg;

    private String contraindicacoes;

    @Column(name = "servidor_em")
    private OffsetDateTime servidorEm;

    private Integer versao;

    @Column(name = "deletado_em")
    private OffsetDateTime deletadoEm;

    public Medicamento comMetadadosSync(Integer versaoInicial, OffsetDateTime agora) {
        Medicamento copia = new Medicamento();
        copia.nome = this.nome;
        copia.principioAtivo = this.principioAtivo;
        copia.apresentacao = this.apresentacao;
        copia.doseMaximaDiaMg = this.doseMaximaDiaMg;
        copia.contraindicacoes = this.contraindicacoes;
        copia.versao = (this.versao != null) ? this.versao : versaoInicial;
        copia.servidorEm = agora;
        copia.deletadoEm = null;
        return copia;
    }

    public Integer getId() {
        return id;
    }

    public String getNome() {
        return nome;
    }

    public String getPrincipioAtivo() {
        return principioAtivo;
    }

    public String getApresentacao() {
        return apresentacao;
    }

    public BigDecimal getDoseMaximaDiaMg() {
        return doseMaximaDiaMg;
    }

    public String getContraindicacoes() {
        return contraindicacoes;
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