package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;
import org.springframework.stereotype.Component;

// Vence quem editou por último (carimbo de data/hora mais recente)
@Component
public class UltimaEscritaVence implements ConflictStrategy {
    public String nome() { return "ULTIMA_ESCRITA"; }
    public boolean clienteVence(OffsetDateTime cliente, OffsetDateTime servidor) {
        return cliente.isAfter(servidor);
    }
}