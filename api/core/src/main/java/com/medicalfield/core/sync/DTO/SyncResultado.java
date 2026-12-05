package com.medicalfield.core.sync.DTO;

import java.util.UUID;

// status: APLICADA | CONFLITO | REJEITADA | ERRO | NAO_PROCESSADA
public record SyncResultado(UUID idOperacao, String status, String vencedor,
                            String detalhe, boolean repetida) {}
