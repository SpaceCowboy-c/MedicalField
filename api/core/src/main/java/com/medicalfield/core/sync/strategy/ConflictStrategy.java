package com.medicalfield.core.sync.strategy;

import java.time.OffsetDateTime;

// Strategy Pattern: cada classe é um algoritmo de resolução de conflito
public interface ConflictStrategy {
    String nome();
    // true = a versão do app vence; false = a do servidor é mantida
    boolean clienteVence(OffsetDateTime atualizadoEmCliente, OffsetDateTime atualizadoEmServidor);
}