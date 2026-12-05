package com.medicalfield.core.sync.DTO;

import com.medicalfield.core.atendimento.DTO.AtendimentoRequest;
import com.medicalfield.core.pessoa.DTO.PessoaRequest;
import com.medicalfield.core.prontuario.DTO.ProntuarioRequest;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;

public record SyncOperacaoRequest(
        @NotNull(message = "idOperacao é obrigatório") UUID idOperacao,
        @NotNull @Pattern(regexp = "pessoa|prontuario|atendimento",
                          message = "entidade deve ser pessoa, prontuario ou atendimento") String entidade,
        PessoaRequest pessoa,
        ProntuarioRequest prontuario,
        AtendimentoRequest atendimento
) {}