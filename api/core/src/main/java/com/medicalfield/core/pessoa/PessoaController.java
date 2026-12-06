package com.medicalfield.core.pessoa;

import com.medicalfield.core.pessoa.DTO.PessoaRequest;
import com.medicalfield.core.security.Profissional;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;

//classe que controla as requisições
@RestController
public class PessoaController {

    private final PessoaRepository repo; //repositorio


    public PessoaController(PessoaRepository repo) {
        this.repo = repo;
    }

    @PostMapping("/pessoa")
    public ResponseEntity<Pessoa> criar(@Valid @RequestBody PessoaRequest req,
                                        @AuthenticationPrincipal Profissional profissional) {

        Optional<Pessoa> existente = repo.findById(req.id());     
        if (existente.isPresent()) {
            return ResponseEntity.ok(existente.get()); 
        }

        OffsetDateTime atualizadoEm = 
                req.atualizadoEm() != null ? req.atualizadoEm() : OffsetDateTime.now();


        Pessoa nova = new Pessoa(
                req.id(), req.nome(), req.cpf(), req.dataNascimento(),
                req.sexo(), req.telefone(), req.email(),
                profissional.id(), atualizadoEm);

        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(nova)); // 201
    }

    @GetMapping("/pessoa")
    public List<Pessoa> listar() {
        return repo.findByDeletadoEmIsNullOrderByNome();
    }
    // GET /pessoa/{id}: uma pessoa (ADMIN e SOCORRISTA)
    @GetMapping("/pessoa/{id}")
    public ResponseEntity<?> buscar(@PathVariable UUID id) {
        return repo.findById(id)
            .<ResponseEntity<?>>map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Pessoa não encontrada")));
}
}