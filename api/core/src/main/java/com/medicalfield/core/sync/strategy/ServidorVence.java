package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;
import org.springframework.stereotype.Component;

// Alternativa: o servidor sempre prevalece (útil para demonstrar a troca de estratégia)
@Component
public class ServidorVence implements ConflictStrategy {
    public String nome() { return "SERVIDOR_VENCE"; }
    public boolean clienteVence(OffsetDateTime cliente, OffsetDateTime servidor) {
        return false;
    }
}