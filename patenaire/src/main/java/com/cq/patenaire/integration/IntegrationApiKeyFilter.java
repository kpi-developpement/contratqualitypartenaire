package com.cq.patenaire.integration;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Protection optionnelle de /api/v1/integration/* : active uniquement si
 * cq.integration.api-key (variable CQ_INTEGRATION_API_KEY) est renseignée.
 * Sans clé configurée, l'API reste ouverte comme le reste de l'application.
 */
@Configuration
public class IntegrationApiKeyFilter {

    @Bean
    public FilterRegistrationBean<OncePerRequestFilter> integrationApiKeyFilterRegistration(
            @Value("${cq.integration.api-key:}") String apiKey
    ) {
        OncePerRequestFilter filter = new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                    throws ServletException, IOException {
                if (apiKey == null || apiKey.isBlank() || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
                    chain.doFilter(request, response);
                    return;
                }
                String provided = request.getHeader("X-Api-Key");
                if (provided != null && MessageDigest.isEqual(
                        provided.getBytes(StandardCharsets.UTF_8), apiKey.getBytes(StandardCharsets.UTF_8))) {
                    chain.doFilter(request, response);
                    return;
                }
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"Clé API d'intégration manquante ou invalide.\"}");
            }
        };
        FilterRegistrationBean<OncePerRequestFilter> registration = new FilterRegistrationBean<>(filter);
        registration.addUrlPatterns("/api/v1/integration/*");
        registration.setName("integrationApiKeyFilter");
        return registration;
    }
}
