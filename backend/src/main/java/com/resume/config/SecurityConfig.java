package com.resume.config;

import com.resume.security.JwtFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.util.matcher.AnyRequestMatcher;

@Configuration
public class SecurityConfig {

    /** Public reads. HEAD is listed too, because Spring MVC answers it from a GET mapping. */
    private static final String[] PUBLIC_READS = {
            "/api/profile", "/api/projects", "/api/projects/*", "/api/experience", "/api/contact/validate-email",
            // Railway's health check, and the info endpoint. No other actuator endpoint is exposed.
            "/actuator/health", "/actuator/health/**", "/actuator/info"};

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtFilter jwtFilter) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(c -> {})
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(h -> h
                // TLS ends at Railway's proxy, so the app sees plain HTTP and
                // Spring would skip HSTS. Railway serves only HTTPS publicly.
                .httpStrictTransportSecurity(hsts -> hsts
                    .requestMatcher(AnyRequestMatcher.INSTANCE)
                    .includeSubDomains(true)
                    .maxAgeInSeconds(63072000))
                .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
            // Deny by default: a route is reachable only if it is listed here. A new controller
            // therefore starts locked out, not public. SecurityRoutesTest checks every request
            // mapping in the application against this list.
            .authorizeHttpRequests(a -> a
                // CORS preflight carries no credentials.
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.GET, PUBLIC_READS).permitAll()
                .requestMatchers(HttpMethod.HEAD, PUBLIC_READS).permitAll()
                // The contact form, and sign-in itself.
                .requestMatchers(HttpMethod.POST, "/api/contact", "/api/admin/auth/login").permitAll()
                // Where Spring Boot sends its own errors; without it a 404 or 500 body becomes a 403.
                .requestMatchers("/error").permitAll()
                // Springdoc, as before (owner item #5 in SECURITY_REVIEW.md: still public).
                .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs", "/v3/api-docs/**",
                        "/v3/api-docs.yaml").permitAll()
                .requestMatchers("/api/admin/**").authenticated()
                .anyRequest().denyAll()
            )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
