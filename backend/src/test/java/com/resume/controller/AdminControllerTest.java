package com.resume.controller;

import tools.jackson.databind.ObjectMapper;
import com.resume.model.Message;
import com.resume.repository.MessageRepository;
import com.resume.security.JwtFilter;
import com.resume.security.ClientAddressResolver;
import com.resume.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(AdminController.class)
@Import(ClientAddressResolver.class)
@AutoConfigureMockMvc(addFilters = false)
@TestPropertySource(properties = {
        "admin.username=admin",
        "admin.password-hash=$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj8lLxKQZK.",
        "jwt.secret=test-secret-key-min-256-bits-long-aaaaaaaaaaaaaaaaaaa",
        "jwt.expiry-ms=3600000"
})
class AdminControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @MockitoBean MessageRepository messageRepository;
    @MockitoBean JwtUtil jwtUtil;
    @MockitoBean JwtFilter jwtFilter;
    @MockitoBean PasswordEncoder passwordEncoder;
    @MockitoBean com.resume.security.LoginRateLimiter loginRateLimiter;

    @org.junit.jupiter.api.BeforeEach
    void limiterAllowsByDefault() {
        when(loginRateLimiter.tryReserve(anyString())).thenReturn(true);
    }

    @Test
    void login_whenTooManyFailedAttempts_returns429WithoutCheckingThePassword() throws Exception {
        when(loginRateLimiter.tryReserve("203.0.113.7")).thenReturn(false);
        when(loginRateLimiter.windowSeconds()).thenReturn(900L);

        String body = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "secret"));

        mockMvc.perform(post("/api/admin/auth/login")
                        .header("X-Forwarded-For", "198.51.100.1, 203.0.113.7")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "900"));

        org.mockito.Mockito.verifyNoInteractions(passwordEncoder);
    }

    @Test
    void login_keysTheLimiterOnTheProxyAddedAddress_notOnWhatTheCallerSent() throws Exception {
        when(loginRateLimiter.tryReserve("203.0.113.7")).thenReturn(false);
        when(loginRateLimiter.windowSeconds()).thenReturn(900L);
        String body = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "secret"));

        // A different forged first entry each time still lands on the same, blocked, client.
        for (String forged : new String[] {"192.0.2.1", "192.0.2.2", "not-an-ip"}) {
            mockMvc.perform(post("/api/admin/auth/login")
                            .header("X-Forwarded-For", forged + ", 203.0.113.7")
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isTooManyRequests());
        }
    }

    @Test
    void login_reservesAnAttemptForTheClient_andReleasesItOnSuccess() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "wrongpass"));
        when(passwordEncoder.matches(eq("wrongpass"), any())).thenReturn(false);

        mockMvc.perform(post("/api/admin/auth/login")
                        .header("X-Forwarded-For", "203.0.113.7")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        // The attempt was reserved before the password was checked, and is left counted.
        org.mockito.Mockito.verify(loginRateLimiter).tryReserve("203.0.113.7");
        org.mockito.Mockito.verify(loginRateLimiter, org.mockito.Mockito.never()).releaseReservation(anyString());

        when(passwordEncoder.matches(eq("secret"), any())).thenReturn(true);
        when(jwtUtil.generate("admin")).thenReturn("generated-jwt-token");
        String good = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "secret"));

        mockMvc.perform(post("/api/admin/auth/login")
                        .header("X-Forwarded-For", "203.0.113.7")
                        .contentType(MediaType.APPLICATION_JSON).content(good))
                .andExpect(status().isOk());
        org.mockito.Mockito.verify(loginRateLimiter).releaseReservation("203.0.113.7");
    }

    @Test
    void login_withAnOversizedUsernameOrPassword_returns400WithoutCheckingThePassword() throws Exception {
        for (Map<String, String> body : List.of(
                Map.of("username", "a".repeat(101), "password", "secret"),
                Map.of("username", "admin", "password", "p".repeat(257)))) {
            mockMvc.perform(post("/api/admin/auth/login")
                            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isBadRequest());
        }
        org.mockito.Mockito.verifyNoInteractions(passwordEncoder);
    }

    @Test
    void login_withFieldsAtTheLimit_isAccepted() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("username", "a".repeat(100), "password", "p".repeat(256)));
        when(passwordEncoder.matches(any(), any())).thenReturn(false);

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void login_withCorrectCredentials_returnsToken() throws Exception {
        when(passwordEncoder.matches(eq("secret"), any())).thenReturn(true);
        when(jwtUtil.generate("admin")).thenReturn("generated-jwt-token");

        String body = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "secret"));

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("generated-jwt-token"));
    }

    @Test
    void login_withWrongPassword_returns401() throws Exception {
        when(passwordEncoder.matches(any(), any())).thenReturn(false);

        String body = objectMapper.writeValueAsString(Map.of("username", "admin", "password", "wrongpass"));

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void login_withWrongUsername_returns401() throws Exception {
        when(passwordEncoder.matches(any(), any())).thenReturn(false);

        String body = objectMapper.writeValueAsString(Map.of("username", "baduser", "password", "secret"));

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getMessages_returnsList() throws Exception {
        Message m = new Message();
        m.setName("Alice");
        m.setSubject("Hello");
        when(messageRepository.findAllByOrderBySentAtDesc()).thenReturn(List.of(m));

        mockMvc.perform(get("/api/admin/messages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Alice"));
    }

    @Test
    void markRead_setsReadByDefault_andStaysReadWhenRepeated() throws Exception {
        Message m = new Message();
        m.setRead(false);
        m.setName("Bob");
        when(messageRepository.findById(1L)).thenReturn(Optional.of(m));
        when(messageRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        mockMvc.perform(patch("/api/admin/messages/1/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
        // A retry must not flip it back.
        mockMvc.perform(patch("/api/admin/messages/1/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
    }

    @Test
    void markRead_withReadFalse_marksUnread() throws Exception {
        Message m = new Message();
        m.setRead(true);
        m.setName("Bob");
        when(messageRepository.findById(1L)).thenReturn(Optional.of(m));
        when(messageRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        mockMvc.perform(patch("/api/admin/messages/1/read").param("read", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(false));
    }

    @Test
    void markRead_returns404_whenNotFound() throws Exception {
        when(messageRepository.findById(99L)).thenReturn(Optional.empty());

        mockMvc.perform(patch("/api/admin/messages/99/read"))
                .andExpect(status().isNotFound());
    }
}
