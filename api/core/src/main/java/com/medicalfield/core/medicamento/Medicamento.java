package com.medicalfield.core.medicamento;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

//O Medicamento.java é a classe Java que representa uma linha da tabela medicamento do banco: 
// cada atributo é uma coluna, e cada objeto é um medicamento.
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