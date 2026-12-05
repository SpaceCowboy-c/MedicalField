package com.medicalfield.core.pessoa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;
import com.medicalfield.core.pessoa.DTO.PessoaRequest;

// Entidade: cada objeto desta classe é uma linha da tabela "pessoa"
@Entity
@Table(name = "pessoa")
public class Pessoa {

    @Id
    private UUID id;

    private String nome;

    private String cpf;                     

    @Column(name = "data_nascimento")
    private LocalDate dataNascimento;        

    private String sexo;                      

    private String telefone;

    private String email;                     

    @Column(name = "criado_por")
    private Integer criadoPor;


    @Column(name = "atualizado_em")
    private OffsetDateTime atualizadoEm;

    @Column(name = "servidor_em")
    private OffsetDateTime servidorEm;

    private Integer versao;

    @Column(name = "deletado_em")
    private OffsetDateTime deletadoEm;

    protected Pessoa() {}

    // Construtor usado pelo Controller ao criar uma pessoa nova
    public Pessoa(UUID id, String nome, String cpf, LocalDate dataNascimento,
                  String sexo, String telefone, String email, Integer criadoPor,
                  OffsetDateTime atualizadoEm) {
        this.id = id;
        this.nome = nome;
        this.cpf = cpf;
        this.dataNascimento = dataNascimento;
        this.sexo = sexo;
        this.telefone = telefone;
        this.email = email;
        this.criadoPor = criadoPor;
        this.atualizadoEm = atualizadoEm;
        this.servidorEm = OffsetDateTime.now(); 
        this.versao = 1;
    }

    // Atualiza esta pessoa com os dados vindos do app (usado na sincronização)
    public void atualizarDe(PessoaRequest r, OffsetDateTime atualizadoEm) {
        this.nome = r.nome();
        this.cpf = r.cpf();
        this.dataNascimento = r.dataNascimento();
        this.sexo = r.sexo();
        this.telefone = r.telefone();
        this.email = r.email();
        this.atualizadoEm = atualizadoEm;           // hora da edição no celular
        this.servidorEm = OffsetDateTime.now();     // carimbo do servidor
        this.versao = this.versao + 1;              // sobe a versão
    }


    public UUID getId() { 
        return id; 
    }
    public String getNome() { 
        return nome; 
    }
    public String getCpf() { 
        return cpf; 
    }
    public LocalDate getDataNascimento() { 
        return dataNascimento; 
    }
    public String getSexo() { 
        return sexo; 
    }
    public String getTelefone() { 
        return telefone; 
    }
    public String getEmail() { 
        return email; 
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