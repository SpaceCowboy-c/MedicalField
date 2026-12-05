package com.medicalfield.core.prontuario;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import com.medicalfield.core.prontuario.DTO.ProntuarioRequest;

@Entity
@Table(name = "prontuario")
public class Prontuario {

    @Id
    private UUID id;

    @Column(name = "pessoa_id")
    private UUID pessoaId;

    @Column(name = "tipo_sanguineo")
    private String tipoSanguineo;

    private String alergias;        

    @Column(name = "condicoes_cronicas")
    private String condicoesCronicas;

    @Column(name = "uso_continuo")
    private String usoContinuo;

    private String observacoes;

    @Column(name = "criado_por")
    private Integer criadoPor;

    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;  // relógio do celular (Strategy de conflito)

    @Column(name = "servidor_em")
    private OffsetDateTime servidorEm;    // relógio do servidor (cursor do pull)

    private Integer versao;

    @Column(name = "deletado_em")
    private OffsetDateTime deletadoEm;

    protected Prontuario() {}

    public Prontuario(UUID id, UUID pessoaId, String tipoSanguineo, String alergias,
                      String condicoesCronicas, String usoContinuo, String observacoes,
                      Integer criadoPor, OffsetDateTime atualizadoEm) {
        this.id = id;
        this.pessoaId = pessoaId;
        this.tipoSanguineo = tipoSanguineo;
        this.alergias = alergias;
        this.condicoesCronicas = condicoesCronicas;
        this.usoContinuo = usoContinuo;
        this.observacoes = observacoes;
        this.criadoPor = criadoPor;
        this.atualizadoEm = atualizadoEm;
        this.servidorEm = OffsetDateTime.now();
        this.versao = 1;
    }

    public void atualizarDe(ProntuarioRequest r, OffsetDateTime atualizadoEm) {
        this.tipoSanguineo = r.tipoSanguineo();
        this.alergias = r.alergias();
        this.condicoesCronicas = r.condicoesCronicas();
        this.usoContinuo = r.usoContinuo();
        this.observacoes = r.observacoes();
        this.atualizadoEm = atualizadoEm;
        this.servidorEm = OffsetDateTime.now();
        this.versao = this.versao + 1;
    }

    public UUID getId() { 
        return id; 
    }
    public UUID getPessoaId() { 
        return pessoaId; 
    }
    public String getTipoSanguineo() { 
        return tipoSanguineo; 
    }
    public String getAlergias() { 
        return alergias; 
    }
    public String getCondicoesCronicas() { 
        return condicoesCronicas; 
    }
    public String getUsoContinuo() { 
        return usoContinuo; 
    }
    public String getObservacoes() { 
        return observacoes; 
    }
    public Integer getCriadoPor() { 
        return criadoPor; 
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
