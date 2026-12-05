package com.resume.controller;

import tools.jackson.databind.ObjectMapper;
import com.resume.dto.ContactRequest;
import com.resume.model.Message;
import com.resume.security.ClientAddressResolver;
import com.resume.security.JwtFilter;
import com.resume.security.JwtUtil;
import com.resume.service.ContactService;
import com.resume.service.EmailValidationRateLimiter;
import com.resume.service.EmailValidationService;
import com.resume.service.RateLimitService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ContactController.class)
@Import(ClientAddressResolver.class)
@AutoConfigureMockMvc(addFilters = false)
class ContactControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @MockitoBean ContactService         contactService;
    @MockitoBean EmailValidationService emailValidator;
    @MockitoBean RateLimitService       rateLimiter;
    @MockitoBean EmailValidationRateLimiter validationLimiter;
    @MockitoBean JwtUtil                jwtUtil;
    @MockitoBean JwtFilter              jwtFilter;

    @Test
    void postContact_withValidBody_returns200WithSuccessTrue() throws Exception {
        when(rateLimiter.isAllowed(anyString())).thenReturn(true);
        when(emailValidator.validate(anyString()))
                .thenReturn(EmailValidationService.ValidationResult.ok());
        when(contactService.handle(any(ContactRequest.class))).thenReturn(new Message());

        String body = objectMapper.writeValueAsString(
                new ContactRequest("Alice", "alice@example.com", "Hello", "World payload here"));

        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void postContact_keysTheRateLimitOnTheProxyAddedAddress_notOnWhatTheCallerSent() throws Exception {
        when(rateLimiter.isAllowed(anyString())).thenReturn(false);
        String body = objectMapper.writeValueAsString(
                new ContactRequest("Bob", "bob@example.com", "Hi", "Payload body text here"));

        for (String forged : new String[] {"192.0.2.1", "192.0.2.2", "<script>"}) {
            mockMvc.perform(post("/api/contact")
                            .header("X-Forwarded-For", forged + ", 203.0.113.7")
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isTooManyRequests());
        }
        verify(rateLimiter, org.mockito.Mockito.times(3)).isAllowed("203.0.113.7");
    }

    @Test
    void postContact_aForgedLeftmostForwardedForEntryCannotChooseTheKey_andXRealIpWins() throws Exception {
        when(rateLimiter.isAllowed(anyString())).thenReturn(false);
        String body = objectMapper.writeValueAsString(
                new ContactRequest("Bob", "bob@example.com", "Hi", "Payload body text here"));

        for (String forged : new String[] {"192.0.2.1", "192.0.2.2"}) {
            mockMvc.perform(post("/api/contact")
                            .header("X-Forwarded-For", forged + ", 198.51.100.4")
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isTooManyRequests());
            mockMvc.perform(post("/api/contact")
                            .header("X-Real-IP", "203.0.113.7")
                            .header("X-Forwarded-For", forged + ", 198.51.100.4")
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isTooManyRequests());
        }
        verify(rateLimiter, org.mockito.Mockito.times(2)).isAllowed("198.51.100.4");
        verify(rateLimiter, org.mockito.Mockito.times(2)).isAllowed("203.0.113.7");
    }

    @Test
    void postContact_withBlankName_returns400() throws Exception {
        String body = "{\"name\":\"\",\"email\":\"alice@example.com\",\"subject\":\"Hi\",\"body\":\"Payload\"}";
        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void postContact_withInvalidEmail_returns400() throws Exception {
        String body = "{\"name\":\"Alice\",\"email\":\"not-an-email\",\"subject\":\"Hi\",\"body\":\"Payload\"}";
        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void postContact_withEmailLongerThanTheColumn_returns400() throws Exception {
        // The messages.email column is VARCHAR(255); @Email alone accepts longer addresses.
        // 262 characters made of valid labels (each under 64), so only the
        // length rule rejects it.
        String email = "a@" + ("b".repeat(60) + ".").repeat(4) + "c".repeat(12) + ".com";
        String body = objectMapper.writeValueAsString(new ContactRequest("Alice", email, "Hi", "Payload here"));
        mockMvc.perform(post("/api/contact")
                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void postContact_rateLimited_returns429() throws Exception {
        when(rateLimiter.isAllowed(anyString())).thenReturn(false);
        String body = objectMapper.writeValueAsString(
                new ContactRequest("Bob", "bob@example.com", "Hi", "Payload body text here"));
        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void postContact_disposableEmail_returns422() throws Exception {
        when(rateLimiter.isAllowed(anyString())).thenReturn(true);
        when(emailValidator.validate(anyString()))
                .thenReturn(EmailValidationService.ValidationResult.reject("Disposable addresses not accepted."));
        String body = objectMapper.writeValueAsString(
                new ContactRequest("Eve", "eve@mailinator.com", "Hi", "Payload body text here"));
        mockMvc.perform(post("/api/contact")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Disposable addresses not accepted."));
        // Nothing was saved, so the attempt does not use up the sender's limit.
        verify(rateLimiter).release(anyString());
    }

    @Test
    void validateEmail_validDomain_returns200() throws Exception {
        when(validationLimiter.isAllowed(anyString())).thenReturn(true);
        when(emailValidator.validate("user@gmail.com"))
                .thenReturn(EmailValidationService.ValidationResult.ok());
        mockMvc.perform(get("/api/contact/validate-email").param("email", "user@gmail.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void validateEmail_rateLimited_returns429WithoutLookingUpTheDomain() throws Exception {
        when(validationLimiter.isAllowed("203.0.113.7")).thenReturn(false);

        mockMvc.perform(get("/api/contact/validate-email").param("email", "user@gmail.com")
                        .header("X-Forwarded-For", "192.0.2.1, 203.0.113.7"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false));

        org.mockito.Mockito.verifyNoInteractions(emailValidator);
    }

    @Test
    void validateEmail_disposableDomain_returns422() throws Exception {
        when(validationLimiter.isAllowed(anyString())).thenReturn(true);
        when(emailValidator.validate("u@mailinator.com"))
                .thenReturn(EmailValidationService.ValidationResult.reject("Disposable not accepted."));
        mockMvc.perform(get("/api/contact/validate-email").param("email", "u@mailinator.com"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false));
    }
}
