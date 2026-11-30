package com.medicalfield.core.prontuario.DTO;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ProntuarioRequest(

        @NotNull(message = "id é obrigatório")
        UUID id,

        @NotNull(message = "pessoaId é obrigatório")
        UUID pessoaId,

        @Pattern(regexp = "A\\+|A-|B\\+|B-|AB\\+|AB-|O\\+|O-",
                 message = "tipoSanguineo deve ser A+, A-, B+, B-, AB+, AB-, O+ ou O-")
        String tipoSanguineo,

        String alergias,
        String condicoesCronicas,
        String usoContinuo,
        String observacoes,

        OffsetDateTime atualizadoEm
) {}

