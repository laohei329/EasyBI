package com.easybi.server.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.InsufficientAuthenticationException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ApiAuthenticationEntryPointTest {

    private final ApiAuthenticationEntryPoint entryPoint =
            new ApiAuthenticationEntryPoint(new ObjectMapper());

    @Test
    void writesRFail401Json() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        entryPoint.commence(
                new MockHttpServletRequest("GET", "/api/v1/categories"),
                response,
                new InsufficientAuthenticationException("Unauthorized"));

        assertEquals(401, response.getStatus());
        assertTrue(response.getContentType().startsWith("application/json"));
        var body = new ObjectMapper().readTree(response.getContentAsString());
        assertEquals(401, body.get("code").asInt());
        assertEquals("Unauthorized", body.get("message").asText());
        assertTrue(body.get("data").isNull());
    }
}
