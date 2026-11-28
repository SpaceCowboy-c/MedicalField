package com.medicalfield.core.middleware;

import com.medicalfield.core.security.Profissional;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.Timestamp;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

// Grava uma linha em log_acesso por requisição (mesmos campos do Auth).
// Ordem mais alta que a do Security, para registrar também os 401.
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AuditoriaFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(AuditoriaFilter.class);
    private final JdbcTemplate jdbc;

    public AuditoriaFilter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        long inicio = System.currentTimeMillis();
        Timestamp dataHora = new Timestamp(inicio);

        try {
            chain.doFilter(req, res);
        } finally {
            try {
                // Só há profissional se o JwtFilter validou o token
                Integer profissionalId = null;
                Authentication a = SecurityContextHolder.getContext().getAuthentication();
                if (a != null && a.getPrincipal() instanceof Profissional p) {
                    profissionalId = p.id();
                }
                jdbc.update("""
                    INSERT INTO log_acesso
                      (data_hora, ip_cliente, profissional_id, metodo, rota, status_code, tempo_ms, servico)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'core')
                    """,
                    dataHora, req.getRemoteAddr(), profissionalId, req.getMethod(),
                    req.getRequestURI(), res.getStatus(),
                    (int) (System.currentTimeMillis() - inicio));
            } catch (Exception e) {
                // O log nunca derruba a requisição
                log.error("Falha ao gravar log: {}", e.getMessage());
            }
        }
    }
}