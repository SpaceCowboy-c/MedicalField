package com.medicalfield.core.pessoa;

import com.medicalfield.core.pessoa.DTO.PessoaRequest;
import com.medicalfield.core.security.Profissional;
import jakarta.validation.Valid;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PessoaController {

    private final PessoaRepository repo;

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

        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(nova));
    }

    @GetMapping("/pessoa")
    public List<Pessoa> listar() {
        return repo.findByDeletadoEmIsNullOrderByNome();
    }

    @GetMapping("/pessoa/{id}")
    public ResponseEntity<?> buscar(@PathVariable UUID id) {
        return repo.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("erro", "Pessoa não encontrada")));
    }

    @DeleteMapping("/pessoa/{id}")
    public ResponseEntity<?> excluir(@PathVariable UUID id) {
        Optional<Pessoa> existente = repo.findById(id);
        if (existente.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Pessoa não encontrada"));
        }

        Pessoa pessoa = existente.get();
        OffsetDateTime agora = OffsetDateTime.now();

        // 1. Tenta soft delete via método (setter ou método de domínio)
        for (String nomeMetodo : List.of("setDeletadoEm", "marcarDeletado", "marcarComoDeletado")) {
            try {
                Method m = pessoa.getClass().getMethod(nomeMetodo, OffsetDateTime.class);
                m.invoke(pessoa, agora);
                repo.save(pessoa);
                return ResponseEntity.noContent().build();
            } catch (NoSuchMethodException ignored) {
            } catch (Exception e) {
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(Map.of("erro", "Falha ao excluir pessoa: " + e.getMessage()));
            }
        }

        // 2. Tenta soft delete direto no campo deletadoEm (caso não exista setter público)
        try {
            Field campo = pessoa.getClass().getDeclaredField("deletadoEm");
            campo.setAccessible(true);
            campo.set(pessoa, agora);
            repo.save(pessoa);
            return ResponseEntity.noContent().build();
        } catch (NoSuchFieldException ignored) {
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("erro", "Falha ao marcar exclusão: " + e.getMessage()));
        }

        // 3. Fallback: exclusão física no banco
        try {
            repo.delete(pessoa);
            repo.flush();
            return ResponseEntity.noContent().build();
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("erro", "Não é possível excluir pessoa vinculada a outros registros."));
        }
    }
}