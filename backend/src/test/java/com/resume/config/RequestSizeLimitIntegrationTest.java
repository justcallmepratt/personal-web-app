package com.resume.config;

import com.resume.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The size limit behind the real filter chain: MockMvc for declared lengths, a real socket for chunked bodies. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RequestSizeLimitIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired JwtUtil jwt;
    @LocalServerPort int port;

    private static String contactJson(int bodyLength) {
        return "{\"name\":\"A\",\"email\":\"a@example.test\",\"subject\":\"S\",\"body\":\"" + "x".repeat(bodyLength) + "\"}";
    }

    @Test
    void anOversizedBodyWithAContentLength_is413InTheApiErrorShape() throws Exception {
        mockMvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(contactJson(200_000)))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Payload Too Large"));
    }

    @Test
    void anEncodedPathCannotSkipTheLimit() throws Exception {
        for (String path : new String[] {"/%61pi/contact", "/api/%63ontact", "/%61pi/admin/auth/login"}) {
            int status = mockMvc.perform(post(java.net.URI.create(path)).contentType(MediaType.APPLICATION_JSON)
                            .content(contactJson(200_000)))
                    .andReturn().getResponse().getStatus();
            assertThat(status).as(path).isEqualTo(413);
        }
    }

    @Test
    void theEncodedPathReallyReachesTheApi_soTheLimitMattersThere() throws Exception {
        // A small body gets past security and the firewall and is handled by /api/contact.
        int status = mockMvc.perform(post(java.net.URI.create("/%61pi/contact")).contentType(MediaType.APPLICATION_JSON)
                        .content(contactJson(5_000)))
                .andReturn().getResponse().getStatus();
        assertThat(status).isEqualTo(400);   // the contact DTO's own field-size error, not 403 or 404
    }

    @Test
    void anOversizedLoginBodyIsRefusedToo() throws Exception {
        mockMvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"" + "p".repeat(200_000) + "\"}"))
                .andExpect(status().isPayloadTooLarge());
    }

    @Test
    void aNormalRequestIsUnaffected() throws Exception {
        // Valid JSON within the field limits gets past the size filter; the status is whatever the app says.
        int status = mockMvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(contactJson(1_000)))
                .andReturn().getResponse().getStatus();

        assertThat(status).isNotEqualTo(413);
        mockMvc.perform(post("/api/contact").contentType(MediaType.APPLICATION_JSON).content(contactJson(5_000)))
                .andExpect(status().isBadRequest());   // over the DTO's 2,000-character field, not over the size limit
    }

    @Test
    void anOversizedChunkedBody_isCutOffWith413() throws Exception {
        byte[] body = contactJson(200_000).getBytes(StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/contact"))
                .header("Content-Type", "application/json")
                // An input stream of unknown length is sent chunked, with no Content-Length.
                .POST(HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body)))
                .build();

        HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());

        assertThat(response.statusCode()).isEqualTo(413);
        assertThat(response.body()).contains("\"success\":false").contains("Payload Too Large");
    }

    @Test
    void aNormalChunkedBodyIsStillRead() throws Exception {
        byte[] body = contactJson(100).getBytes(StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/contact"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body)))
                .build();

        HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());

        assertThat(response.statusCode()).isNotEqualTo(413).isNotEqualTo(400);
    }

    /** The biggest suggestion the DTO and SuggestionFields allow, with every character written as a \\uXXXX escape. */
    @Test
    void theLargestValidSuggestionFitsUnderTheDefaultLimit() throws Exception {
        String escaped = "\\u0061".repeat(com.resume.service.SuggestionFields.SHORT_TEXT_MAX);
        List<String> items = new ArrayList<>();
        for (int i = 0; i < com.resume.service.SuggestionFields.LIST_MAX_ITEMS; i++) items.add("\"" + escaped + "\"");
        String reason = "\\u0061".repeat(com.resume.service.SuggestionService.REASON_MAX);
        String source = "\\u0061".repeat(com.resume.service.SuggestionService.SOURCE_MAX);
        String json = "{\"targetType\":\"profile\",\"targetId\":9223372036854775807,\"field\":\"techStack\","
                + "\"proposedValue\":[" + String.join(",", items) + "],\"reason\":\"" + reason + "\",\"source\":\"" + source + "\"}";
        String longText = "{\"targetType\":\"profile\",\"field\":\"bio\",\"proposedValue\":\""
                + "\\u0061".repeat(com.resume.service.SuggestionFields.LONG_TEXT_MAX) + "\",\"reason\":\"" + reason + "\"}";

        assertThat((long) json.getBytes(StandardCharsets.UTF_8).length).isLessThanOrEqualTo(RequestSizeLimitFilter.DEFAULT_MAX_BYTES);
        assertThat((long) longText.getBytes(StandardCharsets.UTF_8).length).isLessThanOrEqualTo(RequestSizeLimitFilter.DEFAULT_MAX_BYTES);
        assertThat(json.length()).as("it really is the large case").isGreaterThan(75_000);

        String token = "Bearer " + jwt.generate("admin");
        for (String payload : List.of(json, longText)) {
            int status = mockMvc.perform(post("/api/admin/suggestions").header("Authorization", token)
                            .contentType(MediaType.APPLICATION_JSON).content(payload))
                    .andReturn().getResponse().getStatus();
            assertThat(status).as("not refused for size").isNotEqualTo(413);
        }
    }
}
