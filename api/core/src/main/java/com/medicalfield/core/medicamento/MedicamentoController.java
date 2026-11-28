package com.medicalfield.core.medicamento;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// @RestController: esta classe recebe requisições HTTP e responde em JSON
@RestController
public class MedicamentoController {

    // O Controller só conhece o Repository, nunca escreve SQL
    private final MedicamentoRepository repo;

    // O Spring entrega o repository pronto (injeção de dependência)
    public MedicamentoController(MedicamentoRepository repo) {
        this.repo = repo;
    }

    // GET /medicamento: lista os medicamentos não excluídos, em ordem alfabética
    @GetMapping("/medicamento")
    public List<Medicamento> listar() {
        return repo.findByDeletadoEmIsNullOrderByNome();
    }
}