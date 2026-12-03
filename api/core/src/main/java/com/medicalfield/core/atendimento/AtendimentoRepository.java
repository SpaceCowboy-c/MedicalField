package com.medicalfield.core.atendimento;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AtendimentoRepository extends JpaRepository<Atendimento, UUID> {

    List<Atendimento> findByProntuarioIdAndDeletadoEmIsNullOrderByDataHoraDesc(UUID prontuarioId);

    List<Atendimento> findByDeletadoEmIsNullOrderByDataHoraDesc();
}