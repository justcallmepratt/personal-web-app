package com.resume.config;

import com.resume.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Which routes are public, which need a token, and what happens to everything else.
 *
 * <p>{@code SecurityConfig} ends in {@code denyAll()}, so a new controller is unreachable until
 * a matcher is added for it. This test enumerates the application's request mappings and fails
 * if one is neither under {@code /api/admin/} (authenticated) nor in {@link #PUBLIC} below, so
 * a new route can be neither public nor locked out by accident: whoever adds one must decide
 * here, and the second test checks that the security rules agree with the decision.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityRoutesTest {

    /** Every public route as "METHOD /pattern". Anything else under /api/admin/ needs a token. */
    private static final Set<String> PUBLIC = Set.of(
            "GET /api/profile",
            "GET /api/projects",
            "GET /api/projects/{id}",
            "GET /api/experience",
            "GET /api/contact/validate-email",
            "POST /api/contact",
            "POST /api/admin/auth/login");

    /** Routes registered by libraries, not by this application. */
    private static boolean isFrameworkRoute(String pattern) {
        return pattern.equals("/error")
                || pattern.startsWith("/swagger-ui")
                || pattern.startsWith("/v3/api-docs");
    }

    @Autowired ApplicationContext context;
    @Autowired MockMvc mockMvc;
    @Autowired JwtUtil jwt;

    /** "METHOD /pattern" for every mapping; a mapping with no method restriction gets one entry per common method. */
    private List<String> allRoutes() {
        List<String> routes = new ArrayList<>();
        for (RequestMappingHandlerMapping mapping : context.getBeansOfType(RequestMappingHandlerMapping.class).values()) {
            for (RequestMappingInfo info : mapping.getHandlerMethods().keySet()) {
                Set<String> patterns = info.getPathPatternsCondition().getPatternValues();
                Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
                for (String pattern : patterns) {
                    if (methods.isEmpty()) routes.add("ANY " + pattern);
                    for (RequestMethod method : methods) routes.add(method + " " + pattern);
                }
            }
        }
        return routes;
    }

    private static MockHttpServletRequestBuilder build(String route) {
        String[] parts = route.split(" ", 2);
        HttpMethod method = parts[0].equals("ANY") ? HttpMethod.GET : HttpMethod.valueOf(parts[0]);
        return request(method, parts[1].replaceAll("\\{[^}]+}", "1")).contentType("application/json").content("{}");
    }

    @Test
    void everyMappingIsEitherAdminOnlyOrExplicitlyPublic() {
        Set<String> unclassified = new TreeSet<>();
        for (String route : allRoutes()) {
            String pattern = route.substring(route.indexOf(' ') + 1);
            boolean admin = pattern.startsWith("/api/admin/") && !PUBLIC.contains(route);
            if (!admin && !PUBLIC.contains(route) && !isFrameworkRoute(pattern)) unclassified.add(route);
        }

        assertThat(unclassified)
                .as("Add each route to SecurityConfig and to PUBLIC in this test, or put it under /api/admin/")
                .isEmpty();
    }

    @Test
    void theAllowlistHasNoStaleEntries() {
        assertThat(allRoutes()).containsAll(PUBLIC);
    }

    @Test
    void adminRoutesRefuseARequestWithoutAToken_andPublicRoutesDoNot() throws Exception {
        int checked = 0;
        for (String route : allRoutes()) {
            String pattern = route.substring(route.indexOf(' ') + 1);
            if (isFrameworkRoute(pattern)) continue;
            boolean isPublic = PUBLIC.contains(route);
            int status = mockMvc.perform(build(route)).andReturn().getResponse().getStatus();
            if (isPublic) {
                assertThat(status).as(route + " is public, so security must not stop it").isNotIn(401, 403);
            } else {
                assertThat(status).as(route + " needs a token").isEqualTo(403);
            }
            checked++;
        }
        assertThat(checked).as("the enumeration found the application's routes").isGreaterThan(10);
    }

    @Test
    void adminRoutesAreReachableWithAValidToken() throws Exception {
        String token = "Bearer " + jwt.generate("admin");
        for (String route : allRoutes()) {
            String pattern = route.substring(route.indexOf(' ') + 1);
            if (!pattern.startsWith("/api/admin/") || PUBLIC.contains(route)) continue;
            int status = mockMvc.perform(build(route).header("Authorization", token)).andReturn().getResponse().getStatus();
            assertThat(status).as(route + " with a token").isNotIn(401, 403);
        }
    }

    @Test
    void unknownPathsAreDeniedRatherThanPermitted() throws Exception {
        for (String path : List.of("/", "/api", "/api/does-not-exist", "/api/admin", "/nope", "/actuator", "/actuator/env",
                "/h2-console", "/api/profile/extra", "/api/experience/1")) {
            mockMvc.perform(get(path)).andExpect(status().isForbidden());
        }
    }

    @Test
    void aMethodNobodyAllowedIsDeniedOnAPublicPath() throws Exception {
        for (HttpMethod method : List.of(HttpMethod.DELETE, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.POST)) {
            mockMvc.perform(request(method, "/api/profile")).andExpect(status().isForbidden());
        }
        mockMvc.perform(request(HttpMethod.PUT, "/api/contact")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/auth/login")).andExpect(status().isForbidden());
    }

    @Test
    void anUnknownPathUnderAdminStillNeedsAToken_andThenIsA404() throws Exception {
        mockMvc.perform(get("/api/admin/does-not-exist")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/does-not-exist").header("Authorization", "Bearer " + jwt.generate("admin")))
                .andExpect(status().isNotFound());
    }

    @Test
    void theHealthCheckAndInfoStayPublic_includingHead() throws Exception {
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mockMvc.perform(head("/actuator/health")).andExpect(status().isOk());
        mockMvc.perform(get("/actuator/health/liveness")).andExpect(status().is(org.hamcrest.Matchers.not(403)));
        mockMvc.perform(get("/actuator/info")).andExpect(status().isOk());
    }

    @Test
    void theSpringdocRoutesStayAsTheyWere() throws Exception {
        for (String path : List.of("/v3/api-docs", "/v3/api-docs.yaml", "/v3/api-docs/swagger-config",
                "/swagger-ui/index.html", "/swagger-ui.html")) {
            int status = mockMvc.perform(get(path)).andReturn().getResponse().getStatus();
            assertThat(status).as(path).isNotIn(401, 403);
        }
    }

    @Test
    void preflightRequestsAreAnswered() throws Exception {
        for (String path : List.of("/api/contact", "/api/profile", "/api/admin/messages", "/anything")) {
            int status = mockMvc.perform(options(path)
                            .header("Origin", "http://localhost:3000")
                            .header("Access-Control-Request-Method", "GET"))
                    .andReturn().getResponse().getStatus();
            assertThat(status).as(path).isNotIn(401, 403);
        }
    }

    @Test
    void anUnknownPathStillHasTheApiErrorShapeOnceAllowed() throws Exception {
        // The 404 for a path under /api/admin comes from the app, in the API's JSON shape.
        mockMvc.perform(get("/api/admin/does-not-exist").header("Authorization", "Bearer " + jwt.generate("admin")))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.success").value(false));
    }
}
