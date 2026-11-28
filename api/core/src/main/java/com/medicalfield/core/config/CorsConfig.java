package com.medicalfield.core.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

//define quais aplicações podem se comunicar com a API e quais requisições são permitidas.
@Configuration
public class CorsConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource() { 
        CorsConfiguration c = new CorsConfiguration(); //obejto que configura as permissões
        c.addAllowedOriginPattern("*"); //qualquer origem
        c.addAllowedMethod("*"); //todos os metodos
        c.addAllowedHeader("*");
        // Cria uma configuração que associa as regras CORS aos caminhos da API.
        UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
        // Aplica as configurações CORS para todas as rotas da API.
        s.registerCorsConfiguration("/**", c);
        return s;
    }
}