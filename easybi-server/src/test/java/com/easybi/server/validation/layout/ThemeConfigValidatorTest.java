package com.easybi.server.validation.layout;

import com.easybi.common.exception.BizException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ThemeConfigValidatorTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void acceptsValidTheme() throws Exception {
        var theme = mapper.readTree("""
                {"primaryColor":"#1677ff","canvasBackground":"#f5f5f5"}
                """);
        assertDoesNotThrow(() -> ThemeConfigValidator.validate(theme));
    }

    @Test
    void rejectsUnknownField() throws Exception {
        var theme = mapper.readTree("{\"backgroundImage\":\"http://evil.com/x\"}");
        assertThrows(BizException.class, () -> ThemeConfigValidator.validate(theme));
    }
}
