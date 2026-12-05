package com.medicalfield.core.sync;

import com.medicalfield.core.atendimento.AtendimentoRepository;
import com.medicalfield.core.medicamento.MedicamentoRepository;
import com.medicalfield.core.pessoa.PessoaRepository;
import com.medicalfield.core.prontuario.ProntuarioRepository;
import com.medicalfield.core.security.Profissional;
import com.medicalfield.core.sync.DTO.SyncPullResposta;
import com.medicalfield.core.sync.DTO.SyncPushRequest;
import com.medicalfield.core.sync.DTO.SyncResultado;
import jakarta.validation.Valid;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SyncController {

    private static final Logger log = LoggerFactory.getLogger(SyncController.class);

    private final SyncService service;
    private final MedicamentoRepository medRepo;
    private final PessoaRepository pessoaRepo;
    private final ProntuarioRepository prontuarioRepo;
    private final AtendimentoRepository atendimentoRepo;

    public SyncController(SyncService service, MedicamentoRepository medRepo, PessoaRepository pessoaRepo,
                          ProntuarioRepository prontuarioRepo, AtendimentoRepository atendimentoRepo) {
        this.service = service;
        this.medRepo = medRepo;
        this.pessoaRepo = pessoaRepo;
        this.prontuarioRepo = prontuarioRepo;
        this.atendimentoRepo = atendimentoRepo;
    }

    @PostMapping("/sync/push")
    public Map<String, Object> push(@Valid @RequestBody SyncPushRequest req,
                                    @AuthenticationPrincipal Profissional prof) {
        List<SyncResultado> resultados = new ArrayList<>();
        boolean falhou = false;
        for (var op : req.operacoes()) {
            if (falhou) {
                resultados.add(new SyncResultado(op.idOperacao(), "NAO_PROCESSADA", null,
                        "Reenvie após o erro anterior", false));
                continue;
            }
            try {
                resultados.add(service.processar(op, prof));
            } catch (Exception e) {
                log.error("Falha ao processar operação {}", op.idOperacao(), e);
                falhou = true;
                resultados.add(new SyncResultado(op.idOperacao(), "ERRO", null,
                        "Falha temporária; reenvie", false));
            }
        }
        return Map.of("resultados", resultados);
    }

    @GetMapping("/sync/pull")
    public SyncPullResposta pull(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime desde) {

        OffsetDateTime base = desde != null ? desde : OffsetDateTime.parse("1970-01-01T00:00:00Z");

        var meds = medRepo.findByServidorEmGreaterThan(base);
        var pessoas = pessoaRepo.findByServidorEmGreaterThan(base);
        var prontuarios = prontuarioRepo.findByServidorEmGreaterThan(base);
        var atendimentos = atendimentoRepo.findByServidorEmGreaterThan(base);

        OffsetDateTime cursor = Stream.of(
                        meds.stream().map(m -> m.getServidorEm()),
                        pessoas.stream().map(p -> p.getServidorEm()),
                        prontuarios.stream().map(p -> p.getServidorEm()),
                        atendimentos.stream().map(a -> a.getServidorEm()))
                .flatMap(Function.identity())
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(base);

        return new SyncPullResposta(cursor, meds, pessoas, prontuarios, atendimentos);
    }
}