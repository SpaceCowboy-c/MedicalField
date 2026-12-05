package com.medicalfield.core.sync.DTO;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SyncPushRequest(
        @NotEmpty(message = "operacoes é obrigatório")
        @Size(max = 200, message = "máximo de 200 operações por envio")
        @Valid
        List<SyncOperacaoRequest> operacoes
) {}