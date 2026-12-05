package com.medicalfield.core.sync.DTO;

import com.medicalfield.core.atendimento.Atendimento;
import com.medicalfield.core.medicamento.Medicamento;
import com.medicalfield.core.pessoa.Pessoa;
import com.medicalfield.core.prontuario.Prontuario;
import java.time.OffsetDateTime;
import java.util.List;

public record SyncPullResposta(OffsetDateTime cursor, List<Medicamento> medicamentos,
                               List<Pessoa> pessoas, List<Prontuario> prontuarios,
                               List<Atendimento> atendimentos) {}