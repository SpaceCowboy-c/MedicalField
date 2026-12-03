package com.medicalfield.core.atendimento.DTO;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.time.OffsetDateTime;



public record MedicamentoAdministradoRequest(

        @NotNull(message = "medicamentoId é obrigatório") Integer medicamentoId,

        @NotNull(message = "dose é obrigatória") @Positive(message = "dose deve ser maior que zero") BigDecimal dose,

        @Pattern(regexp = "mg|mcg|g|mL|UI", message = "unidade deve ser mg, mcg, g, mL ou UI") String unidade,

        @Pattern(regexp = "[A-Za-zÀ-ÿ ]{0,30}", message = "via deve conter apenas letras") String via,

        @NotNull(message = "administradoEm é obrigatório") OffsetDateTime administradoEm) {
}