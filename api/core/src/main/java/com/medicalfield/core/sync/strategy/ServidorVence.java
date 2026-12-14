package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;
import org.springframework.stereotype.Component;
//Esta é a segunda regra. Mesma interface, mesmo método, mas o algoritmo é outro: devolve sempre falso, 
//então o servidor sempre vence. Duas classes diferentes, o mesmo contrato. Isso é o Strategy."
@Component
public class ServidorVence implements ConflictStrategy {
    public String nome() { return "SERVIDOR_VENCE"; }
    public boolean clienteVence(OffsetDateTime cliente, OffsetDateTime servidor) {
        return false;
    }
}
