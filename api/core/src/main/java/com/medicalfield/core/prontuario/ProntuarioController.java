package com.medicalfield.core.prontuario;
import org.springframework.web.bind.annotation.PutMapping;
import com.medicalfield.core.pessoa.PessoaRepository;
import com.medicalfield.core.prontuario.DTO.ProntuarioRequest;
import com.medicalfield.core.security.Profissional;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ProntuarioController {

    private final ProntuarioRepository repo;
    private final PessoaRepository pessoaRepo; 

    public ProntuarioController(ProntuarioRepository repo, PessoaRepository pessoaRepo) {
        this.repo = repo;
        this.pessoaRepo = pessoaRepo;
    }

    @GetMapping("/prontuario")
    public List<Prontuario> listar() {
        return repo.findByDeletadoEmIsNull();
    }

    @GetMapping("/prontuario/{id}")
    public ResponseEntity<?> buscar(@PathVariable UUID id) {
        Optional<Prontuario> p = repo.findByPessoaIdAndDeletadoEmIsNull(id);
        if (p.isPresent()) {
            return ResponseEntity.ok(p.get());
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("erro", "Prontuário não encontrado"));
    }


    @PostMapping("/prontuario")
    public ResponseEntity<?> criar(@Valid @RequestBody ProntuarioRequest req,
                                   @AuthenticationPrincipal Profissional profissional) {

        Optional<Prontuario> existente = repo.findById(req.id());
        if (existente.isPresent()) {
            return ResponseEntity.ok(existente.get());
        }

        if (!pessoaRepo.existsById(req.pessoaId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Pessoa não encontrada"));
        }

        if (repo.findByPessoaIdAndDeletadoEmIsNull(req.pessoaId()).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("erro", "Esta pessoa já possui prontuário"));
        }

        OffsetDateTime atualizadoEm =
                req.atualizadoEm() != null ? req.atualizadoEm() : OffsetDateTime.now();

        Prontuario novo = new Prontuario(
                req.id(), req.pessoaId(), req.tipoSanguineo(), req.alergias(),
                req.condicoesCronicas(), req.usoContinuo(), req.observacoes(),
                profissional.id(), atualizadoEm);

        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(novo));
    }

    @PutMapping("/prontuario/{id}")
public ResponseEntity<?> atualizar(
        @PathVariable UUID id,
        @Valid @RequestBody ProntuarioRequest req) {

    Optional<Prontuario> existente = repo.findById(id);

    if (existente.isEmpty()) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("erro", "Prontuário não encontrado"));
    }

    Prontuario prontuario = existente.get();

    if (!prontuario.getPessoaId().equals(req.pessoaId())) {
        return ResponseEntity.badRequest()
                .body(Map.of("erro", "A pessoa informada não corresponde ao prontuário"));
    }

    OffsetDateTime atualizadoEm = req.atualizadoEm() != null
            ? req.atualizadoEm()
            : OffsetDateTime.now();

    prontuario.atualizarDe(req, atualizadoEm);

    return ResponseEntity.ok(repo.save(prontuario));
    }
}