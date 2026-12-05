package com.medicalfield.core.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

//verifica o token JWT enviado pelo usuário, identifica o profissional e confirma sua autenticação.
@Component 
public class JwtFilter extends OncePerRequestFilter {

    private final SecretKey chave; 

    public JwtFilter(@Value("${app.jwt.secret}") String segredo) { //recebe o JWT das configurações
        //transforma em bytes e criptografica, usada para validar o JWT
        this.chave = Keys.hmacShaKeyFor(segredo.getBytes(StandardCharsets.UTF_8)); 
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        // Busca o cabeçalho Authorization da requisição.
        String cabecalho = req.getHeader("Authorization");
        
        // Verifica se o cabeçalho existe e se começa com "Bearer "
        if (cabecalho != null && cabecalho.startsWith("Bearer ")) {
            try {
                Claims c = Jwts.parser().verifyWith(chave).build() //valida a assinatura
                        .parseSignedClaims(cabecalho.substring(7)).getPayload();
                // Recupera os dados do profissional armazenados no token
                Profissional p = new Profissional(
                        Integer.valueOf(c.getSubject()),
                        c.get("registro", String.class),
                        c.get("perfil", String.class),
                        c.get("nome", String.class));
                        req.setAttribute("profissional", p);

                 // Cria o objeto de autenticação do Spring Security.
                var auth = new UsernamePasswordAuthenticationToken(
                        p, null, List.of(new SimpleGrantedAuthority("ROLE_" + p.perfil())));
                // Informa ao Spring Security que o profissional está autenticado
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (Exception e) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(req, res);
    }
}