package com.medicalfield.core.pessoa.DTO;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

// DTO: formato do JSON que o app envia no POST /pessoa.
// Um "record" é uma classe de dados imutável (sem getters/setters para escrever).
public record PessoaRequest(

        @NotNull(message = "id é obrigatório")
        UUID id,

        @NotBlank(message = "nome é obrigatório")
        @Size(max = 150, message = "nome deve ter no máximo 150 caracteres")
        String nome,
        
        @Size(max = 14, message = "cpf deve ter no máximo 14 caracteres")
        String cpf,

        LocalDate dataNascimento,

        @Pattern(regexp = "[MFO]", message = "sexo deve ser M, F ou O")
        String sexo,

        @Size(max = 20, message = "telefone deve ter no máximo 20 caracteres")
        String telefone,

        @Size(max = 150, message = "email deve ter no máximo 150 caracteres")
        String email,

        OffsetDateTime atualizadoEm
) {}