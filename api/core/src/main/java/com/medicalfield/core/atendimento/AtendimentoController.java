package com.medicalfield.core.atendimento;

import com.medicalfield.core.atendimento.DTO.AtendimentoRequest;
import com.medicalfield.core.atendimento.DTO.MedicamentoAdministradoRequest;
import com.medicalfield.core.medicamento.Medicamento;
import com.medicalfield.core.medicamento.MedicamentoRepository;
import com.medicalfield.core.pessoa.Pessoa;
import com.medicalfield.core.pessoa.PessoaRepository;
import com.medicalfield.core.prontuario.Prontuario;
import com.medicalfield.core.prontuario.ProntuarioRepository;
import com.medicalfield.core.security.Profissional;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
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
public class AtendimentoController {

    private final AtendimentoRepository repo;
    private final ProntuarioRepository prontuarioRepo;
    private final MedicamentoRepository medicamentoRepo;
    private final PessoaRepository pessoaRepo;

    public AtendimentoController(AtendimentoRepository repo,
            ProntuarioRepository prontuarioRepo,
            MedicamentoRepository medicamentoRepo,
            PessoaRepository pessoaRepo) {
        this.repo = repo;
        this.prontuarioRepo = prontuarioRepo;
        this.medicamentoRepo = medicamentoRepo;
        this.pessoaRepo = pessoaRepo;
    }

    @GetMapping("/atendimento")
    public List<Atendimento> listar() {
        return repo.findByDeletadoEmIsNullOrderByDataHoraDesc();
    }

    @GetMapping("/atendimento/{id}")
    public ResponseEntity<?> porPessoa(@PathVariable UUID id) {
        Optional<Prontuario> prontuario = prontuarioRepo.findByPessoaIdAndDeletadoEmIsNull(id);
        if (prontuario.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Prontuário da pessoa não encontrado"));
        }
        return ResponseEntity.ok(
                repo.findByProntuarioIdAndDeletadoEmIsNullOrderByDataHoraDesc(prontuario.get().getId()));
    }

    // GET /atendimento/ficha/{id}: atendimento + prontuário + pessoa (usado pelo Docs).
    // Aqui {id} é o do ATENDIMENTO.
    @GetMapping("/atendimento/ficha/{id}")
    public ResponseEntity<?> ficha(@PathVariable UUID id) {
        Optional<Atendimento> at = repo.findById(id);
        if (at.isEmpty() || at.get().getDeletadoEm() != null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Atendimento não encontrado"));
        }
        Prontuario pr = prontuarioRepo.findById(at.get().getProntuarioId()).orElse(null);
        Pessoa pe = pr == null ? null : pessoaRepo.findById(pr.getPessoaId()).orElse(null);

        Map<String, Object> corpo = new HashMap<>();
        corpo.put("atendimento", at.get());
        corpo.put("prontuario", pr);
        corpo.put("pessoa", pe);
        return ResponseEntity.ok(corpo);
    }

    @PostMapping("/atendimento")
    public ResponseEntity<?> criar(@Valid @RequestBody AtendimentoRequest req,
            @AuthenticationPrincipal Profissional profissional) {

        Optional<Atendimento> existente = repo.findById(req.id());
        if (existente.isPresent()) {
            return ResponseEntity.ok(existente.get());
        }

        if (!prontuarioRepo.existsById(req.prontuarioId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("erro", "Prontuário não encontrado"));
        }

        List<MedicamentoAdministradoRequest> itens = req.medicamentos() != null ? req.medicamentos() : List.of();
        List<String> jsonItens = new ArrayList<>();

        for (MedicamentoAdministradoRequest m : itens) {
            Optional<Medicamento> cat = medicamentoRepo.findById(m.medicamentoId());
            if (cat.isEmpty() || cat.get().getDeletadoEm() != null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("erro", "Medicamento não encontrado: " + m.medicamentoId()));
            }
            String unidade = m.unidade() != null ? m.unidade() : "mg";

            var max = cat.get().getDoseMaximaDiaMg();
            if ("mg".equals(unidade) && max != null && m.dose().compareTo(max) > 0) {
                return ResponseEntity.badRequest().body(Map.of("erro",
                        "Dose acima do máximo diário (" + max + " mg) para " + cat.get().getNome()));
            }

            String via = m.via() != null && !m.via().isBlank()
                    ? "\"" + m.via().trim() + "\""
                    : "null";
            jsonItens.add("{\"medicamento_id\":" + m.medicamentoId()
                    + ",\"dose\":" + m.dose().toPlainString()
                    + ",\"unidade\":\"" + unidade + "\""
                    + ",\"via\":" + via
                    + ",\"administrado_em\":\"" + m.administradoEm() + "\"}");
        }
        String medicamentosJson = "[" + String.join(",", jsonItens) + "]";

        OffsetDateTime atualizadoEm = req.atualizadoEm() != null ? req.atualizadoEm() : OffsetDateTime.now();

        Atendimento novo = new Atendimento(req, profissional.id(), medicamentosJson, atualizadoEm);
        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(novo));
    }
}