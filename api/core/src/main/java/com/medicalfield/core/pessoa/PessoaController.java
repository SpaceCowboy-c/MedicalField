package com.medicalfield.core.pessoa;

import com.medicalfield.core.pessoa.DTO.PessoaRequest;
import com.medicalfield.core.security.Profissional;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

//classe que controla as requisições
@RestController
public class PessoaController {

    private final PessoaRepository repo; //repositorio

     // Recebe o repositório para utilizar suas funções.
    public PessoaController(PessoaRepository repo) {
        this.repo = repo;
    }

    // Define a rota POST /pessoa para cadastrar uma pessoa.
    @PostMapping("/pessoa")
    public ResponseEntity<Pessoa> criar(@Valid @RequestBody PessoaRequest req,
                                        @AuthenticationPrincipal Profissional profissional) {

        Optional<Pessoa> existente = repo.findById(req.id());     // Verifica se a pessoa já existe pelo ID.
        if (existente.isPresent()) {
            return ResponseEntity.ok(existente.get()); 
        }

         // Utiliza a data recebida ou a data e hora atuais.
        OffsetDateTime atualizadoEm = 
                req.atualizadoEm() != null ? req.atualizadoEm() : OffsetDateTime.now();

         // Cria uma nova pessoa com os dados recebidos e o profissional autenticado.
        Pessoa nova = new Pessoa(
                req.id(), req.nome(), req.cpf(), req.dataNascimento(),
                req.sexo(), req.telefone(), req.email(),
                profissional.id(), atualizadoEm);

        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(nova)); // 201
    }
}