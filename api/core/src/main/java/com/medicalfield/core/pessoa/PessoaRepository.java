package com.medicalfield.core.pessoa;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PessoaRepository extends JpaRepository<Pessoa, UUID> {
    List<Pessoa> findByDeletadoEmIsNullOrderByNome();          
    List<Pessoa> findByServidorEmGreaterThan(OffsetDateTime d); 
}