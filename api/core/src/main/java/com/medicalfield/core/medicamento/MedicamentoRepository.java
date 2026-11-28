package com.medicalfield.core.medicamento;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

//Eu decido a operação, o controller ele vai receber esse pedido,
//vai chamar o repositório que vai fazer essa chamada em SQL no banco.

public interface MedicamentoRepository extends JpaRepository<Medicamento, UUID> {
    List<Medicamento> findByDeletadoEmIsNullOrderByNome();
}
