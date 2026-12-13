package com.medicalfield.core.medicamento;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MedicamentoController {

    private final MedicamentoRepository repo;

    public MedicamentoController(MedicamentoRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/medicamento")
    public List<Medicamento> listar() {
        return repo.findByDeletadoEmIsNullOrderByNome();
    }

    @PostMapping("/medicamento")
    public ResponseEntity<Medicamento> criar(@RequestBody Medicamento medicamento) {
        Medicamento novo = medicamento.comMetadadosSync(1, OffsetDateTime.now());
        Medicamento salvo = repo.save(novo);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }
}