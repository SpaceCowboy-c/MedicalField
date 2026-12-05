package com.medicalfield.core.atendimento;

import com.medicalfield.core.atendimento.DTO.MedicamentoAdministradoRequest;
import com.medicalfield.core.medicamento.Medicamento;
import com.medicalfield.core.medicamento.MedicamentoRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class MedicamentosService {

    private final MedicamentoRepository repo;

    public MedicamentosService(MedicamentoRepository repo) {
        this.repo = repo;
    }

    public String montarJson(List<MedicamentoAdministradoRequest> itens) {
        if (itens == null || itens.isEmpty()) return "[]";
        List<String> json = new ArrayList<>();
        for (MedicamentoAdministradoRequest m : itens) {
            Optional<Medicamento> cat = repo.findById(m.medicamentoId());
            if (cat.isEmpty() || cat.get().getDeletadoEm() != null) {
                throw new IllegalArgumentException("Medicamento não encontrado: " + m.medicamentoId());
            }
            String unidade = m.unidade() != null ? m.unidade() : "mg";
            var max = cat.get().getDoseMaximaDiaMg();
            if ("mg".equals(unidade) && max != null && m.dose().compareTo(max) > 0) {
                throw new IllegalArgumentException(
                        "Dose acima do máximo diário (" + max + " mg) para " + cat.get().getNome());
            }
            String via = m.via() != null && !m.via().isBlank() ? "\"" + m.via().trim() + "\"" : "null";
            json.add("{\"medicamento_id\":" + m.medicamentoId()
                    + ",\"dose\":" + m.dose().toPlainString()
                    + ",\"unidade\":\"" + unidade + "\""
                    + ",\"via\":" + via
                    + ",\"administrado_em\":\"" + m.administradoEm() + "\"}");
        }
        return "[" + String.join(",", json) + "]";
    }
}