package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;

// Strategy Pattern: cada classe é um algoritmo de resolução de conflito
public interface ConflictStrategy {
    String nome();
    //esta é a interface, o contrato. Toda regra de conflito precisa responder uma pergunta: o app vence? 
    //Ela recebe a data de edição do app e a do servidor e devolve verdadeiro ou falso. Aqui não tem regra nenhuma, só a pergunta.
    boolean clienteVence(OffsetDateTime atualizadoEmCliente, OffsetDateTime atualizadoEmServidor);
}
