package com.medicalfield.core.atendimento.DTO;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;


public record AtendimentoRequest(

        @NotNull(message = "id é obrigatório") UUID id,

        @NotNull(message = "prontuarioId é obrigatório") UUID prontuarioId,

        @NotNull(message = "dataHora é obrigatória") OffsetDateTime dataHora,

        @Size(max = 255, message = "localDescricao deve ter no máximo 255 caracteres") String localDescricao,

        @Min(value = -90, message = "latitude inválida") @Max(value = 90, message = "latitude inválida") BigDecimal latitude,

        @Min(value = -180, message = "longitude inválida") @Max(value = 180, message = "longitude inválida") BigDecimal longitude,

        String queixaPrincipal,

        @Min(0) @Max(400) Integer pressaoSistolica,
        @Min(0) @Max(300) Integer pressaoDiastolica,
        @Min(0) @Max(350) Integer freqCardiaca,
        @Min(0) @Max(100) Integer freqRespiratoria,
        @Min(0) @Max(100) Integer saturacaoO2,
        @Min(20) @Max(45) BigDecimal temperatura,
        @Min(0) @Max(1500) Integer glicemia,


        @Min(1) @Max(4) Integer glasgowOcular,
        @Min(1) @Max(5) Integer glasgowVerbal,
        @Min(1) @Max(6) Integer glasgowMotora,

        @Pattern(regexp = "MANCHESTER|START", message = "triagemProtocolo deve ser MANCHESTER ou START") String triagemProtocolo,

        @Pattern(regexp = "VERMELHO|LARANJA|AMARELO|VERDE|AZUL|PRETO", message = "triagemClassificacao inválida") String triagemClassificacao,

        @Valid List<MedicamentoAdministradoRequest> medicamentos,

        String procedimentos,

        @Size(max = 255, message = "destino deve ter no máximo 255 caracteres") String destino,
        
        OffsetDateTime atualizadoEm) {
}