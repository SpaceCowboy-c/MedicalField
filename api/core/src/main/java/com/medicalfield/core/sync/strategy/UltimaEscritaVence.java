package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;
import org.springframework.stereotype.Component;

//esta é a primeira regra. Ela implementa a interface. 
//Se a data do app for mais recente que a do servidor, o app vence. Ou seja, vence quem editou por último."

Aponte o @Component e diga: "Essa anotação faz o Spring conhecer a classe."e)
@Component
public class UltimaEscritaVence implements ConflictStrategy {
    public String nome() { return "ULTIMA_ESCRITA"; }
    public boolean clienteVence(OffsetDateTime cliente, OffsetDateTime servidor) {
        return cliente.isAfter(servidor);
    }
}
