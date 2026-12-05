package com.medicalfield.core.prontuario;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProntuarioRepository extends JpaRepository<Prontuario, UUID> {

    Optional<Prontuario> findByPessoaIdAndDeletadoEmIsNull(UUID pessoaId);

    List<Prontuario> findByDeletadoEmIsNull();

    // Sync pull
    List<Prontuario> findByServidorEmGreaterThan(OffsetDateTime d);
}