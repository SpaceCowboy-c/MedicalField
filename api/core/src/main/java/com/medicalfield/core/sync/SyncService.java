package com.medicalfield.core.sync;

import com.medicalfield.core.atendimento.Atendimento;
import com.medicalfield.core.atendimento.AtendimentoRepository;
import com.medicalfield.core.atendimento.MedicamentosService;
import com.medicalfield.core.atendimento.DTO.AtendimentoRequest;
import com.medicalfield.core.pessoa.Pessoa;
import com.medicalfield.core.pessoa.PessoaRepository;
import com.medicalfield.core.pessoa.DTO.PessoaRequest;
import com.medicalfield.core.prontuario.Prontuario;
import com.medicalfield.core.prontuario.ProntuarioRepository;
import com.medicalfield.core.prontuario.DTO.ProntuarioRequest;
import com.medicalfield.core.security.Profissional;
import com.medicalfield.core.sync.DTO.SyncOperacaoRequest;
import com.medicalfield.core.sync.DTO.SyncResultado;
import com.medicalfield.core.sync.strategy.ConflictStrategy;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncService {

    // Resultado interno de cada operação
    private record Desfecho(UUID entidadeId, String status, String vencedor, String detalhe) {}

    private final JdbcTemplate jdbc;
    private final Validator validator;
    private final PessoaRepository pessoaRepo;
    private final ProntuarioRepository prontuarioRepo;
    private final AtendimentoRepository atendimentoRepo;
    private final MedicamentosService medicamentos;
    private final ConflictStrategy strategy;

    public SyncService(JdbcTemplate jdbc, Validator validator, PessoaRepository pessoaRepo,
                       ProntuarioRepository prontuarioRepo, AtendimentoRepository atendimentoRepo,
                       MedicamentosService medicamentos,
                       //O Spring entrega aqui uma lista com todas as estratégias que existem, as duas classes que vimos.
                       @Value("${app.sync.strategy:ULTIMA_ESCRITA}") String nomeEstrategia,
                       List<ConflictStrategy> estrategias) {
        this.jdbc = jdbc;
        this.validator = validator;
        this.pessoaRepo = pessoaRepo;
        this.prontuarioRepo = prontuarioRepo;
        this.atendimentoRepo = atendimentoRepo;
        this.medicamentos = medicamentos;
        // Aqui ele percorre a lista e pega a estratégia cujo nome é igual ao configurado. Guarda no campo strategy
        this.strategy = estrategias.stream()
                .filter(e -> e.nome().equals(nomeEstrategia)).findFirst()
                .orElseThrow(() -> new IllegalStateException("Estratégia desconhecida: " + nomeEstrategia));
    }

    @Transactional
    public SyncResultado processar(SyncOperacaoRequest op, Profissional prof) {

        var anterior = jdbc.queryForList("""
                SELECT status, resposta->>'detalhe' AS detalhe, resposta->>'vencedor' AS vencedor
                  FROM sync_operacao WHERE id_operacao = ?""", op.idOperacao());
        if (!anterior.isEmpty()) {
            var r = anterior.get(0);
            return new SyncResultado(op.idOperacao(), (String) r.get("status"),
                    (String) r.get("vencedor"), (String) r.get("detalhe"), true);
        }

        Desfecho d = switch (op.entidade()) {
            case "pessoa" -> op.pessoa() == null ? faltaDados() : pessoa(op.pessoa(), prof);
            case "prontuario" -> op.prontuario() == null ? faltaDados() : prontuario(op.prontuario(), prof);
            default -> op.atendimento() == null ? faltaDados() : atendimento(op.atendimento(), prof);
        };

        if (d.entidadeId() != null) {
            jdbc.update("""
                    INSERT INTO sync_operaca
                      (id_operacao, profissional_id, entidade, entidade_id, status, resposta)
                    VALUES (?, ?, ?, ?, ?, ?::jsonb)""",
                    op.idOperacao(), prof.id(), op.entidade(), d.entidadeId(), d.status(),
                    "{\"detalhe\":" + txt(d.detalhe()) + ",\"vencedor\":" + txt(d.vencedor()) + "}");
        }
        return new SyncResultado(op.idOperacao(), d.status(), d.vencedor(), d.detalhe(), false);
    }

    private Desfecho pessoa(PessoaRequest r, Profissional p) {
        String erro = validar(r);
        if (erro != null) return rejeitada(r.id(), erro);
        OffsetDateTime cliente = r.atualizadoEm() != null ? r.atualizadoEm() : OffsetDateTime.now();

        Optional<Pessoa> existente = pessoaRepo.findById(r.id());
        if (existente.isEmpty()) {
            pessoaRepo.save(new Pessoa(r.id(), r.nome(), r.cpf(), r.dataNascimento(),
                    r.sexo(), r.telefone(), r.email(), p.id(), cliente));
            return new Desfecho(r.id(), "APLICADA", null, "Criada");
        }
        Pessoa atual = existente.get();
        return resolver(r.id(), cliente, atual.getAtualizadoEm(), () -> {
            atual.atualizarDe(r, cliente);
            pessoaRepo.save(atual);
        });
    }

    private Desfecho prontuario(ProntuarioRequest r, Profissional p) {
        String erro = validar(r);
        if (erro != null) return rejeitada(r.id(), erro);
        if (!pessoaRepo.existsById(r.pessoaId())) return rejeitada(r.id(), "Pessoa não encontrada");
        OffsetDateTime cliente = r.atualizadoEm() != null ? r.atualizadoEm() : OffsetDateTime.now();

        Optional<Prontuario> existente = prontuarioRepo.findById(r.id());
        if (existente.isEmpty()) {
            if (prontuarioRepo.findByPessoaIdAndDeletadoEmIsNull(r.pessoaId()).isPresent()) {
                return rejeitada(r.id(), "Esta pessoa já possui prontuário");
            }
            prontuarioRepo.save(new Prontuario(r.id(), r.pessoaId(), r.tipoSanguineo(), r.alergias(),
                    r.condicoesCronicas(), r.usoContinuo(), r.observacoes(), p.id(), cliente));
            return new Desfecho(r.id(), "APLICADA", null, "Criado");
        }
        Prontuario atual = existente.get();
        return resolver(r.id(), cliente, atual.getAtualizadoEm(), () -> {
            atual.atualizarDe(r, cliente);
            prontuarioRepo.save(atual);
        });
    }

    private Desfecho atendimento(AtendimentoRequest r, Profissional p) {
        String erro = validar(r);
        if (erro != null) return rejeitada(r.id(), erro);
        if (!prontuarioRepo.existsById(r.prontuarioId())) return rejeitada(r.id(), "Prontuário não encontrado");

        String json;
        try {
            json = medicamentos.montarJson(r.medicamentos());
        } catch (IllegalArgumentException e) {
            return rejeitada(r.id(), e.getMessage());
        }
        OffsetDateTime cliente = r.atualizadoEm() != null ? r.atualizadoEm() : OffsetDateTime.now();

        Optional<Atendimento> existente = atendimentoRepo.findById(r.id());
        if (existente.isEmpty()) {
            atendimentoRepo.save(new Atendimento(r, p.id(), json, cliente));
            return new Desfecho(r.id(), "APLICADA", null, "Criado");
        }
        Atendimento atual = existente.get();
        return resolver(r.id(), cliente, atual.getAtualizadoEm(), () -> {
            atual.atualizarDe(r, json, cliente);
            atendimentoRepo.save(atual);
        });
    }

    private Desfecho resolver(UUID id, OffsetDateTime cliente, OffsetDateTime servidor, Runnable aplicarCliente) {
        if (cliente.isEqual(servidor)) {
            return new Desfecho(id, "APLICADA", null, "Sem alterações (já sincronizado)");
        }
        //Aqui a regra é usada. O serviço pergunta strategy.clienteVence. Se a resposta for sim, grava a versão do app. 
        //Se não, mantém a do servidor. Ele não sabe se é última escrita ou servidor vence: só pergunta.
        if (strategy.clienteVence(cliente, servidor)) {
            aplicarCliente.run();
            return new Desfecho(id, "CONFLITO", "CLIENTE", "Versão do app aplicada (" + strategy.nome() + ")");
        }
        return new Desfecho(id, "CONFLITO", "SERVIDOR", "Versão do servidor mantida (" + strategy.nome() + ")");
    }

    private String validar(Object dto) {
        var v = validator.validate(dto);
        if (v.isEmpty()) return null;
        return v.stream().map(x -> x.getPropertyPath() + ": " + x.getMessage())
                .collect(Collectors.joining("; "));
    }

    private Desfecho rejeitada(UUID id, String motivo) {
        return new Desfecho(id, "REJEITADA", null, motivo);
    }

    private Desfecho faltaDados() {
        return new Desfecho(null, "REJEITADA", null, "Objeto da entidade não informado");
    }

    // Texto JSON seguro (escapa aspas e barras)
    private static String txt(String s) {
        return s == null ? "null" : "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
}
