package com.medicalfield.core.medicamento;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicamentoRepository extends JpaRepository<Medicamento, Integer> {

    List<Medicamento> findByDeletadoEmIsNullOrderByNome();
    List<Medicamento> findByServidorEmGreaterThan(OffsetDateTime d);
}