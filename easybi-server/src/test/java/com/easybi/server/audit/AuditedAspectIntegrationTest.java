package com.easybi.server.audit;

import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.OperationAuditService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 验证 {@link AuditedAspect} 在请求线程捕获 userId/tenantId/IP 并传入 {@link OperationAuditService}。
 */
@SpringBootTest(classes = AuditedAspectIntegrationTest.TestConfig.class)
class AuditedAspectIntegrationTest {

    @Configuration
    @EnableAspectJAutoProxy
    @Import({AuditedAspect.class, AuditedProbeService.class})
    static class TestConfig {
        @Bean
        ObjectMapper objectMapper() {
            return new ObjectMapper();
        }
    }

    @Autowired
    AuditedProbeService probeService;

    @MockBean
    OperationAuditService operationAuditService;

    @MockBean
    UserContextService userContextService;

    @BeforeEach
    void setUp() {
        when(userContextService.currentTenantId()).thenReturn("tenant-a");
        when(userContextService.currentUserId()).thenReturn("user-42");
        AuditRequestContext.set("203.0.113.10", "JUnit");
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-42", "tester", "", java.util.List.of("admin"), java.util.List.of(), java.util.List.of("dashboard:manage"),
                true, null, true, "tenant-a");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @AfterEach
    void tearDown() {
        AuditRequestContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test
    void auditedMethod_passesActorAndRequestContext() {
        probeService.probe("dash-99");

        verify(operationAuditService).logOperation(
                eq("test.probe"),
                eq("probe"),
                eq("dash-99"),
                eq(null),
                eq(true),
                eq(null),
                eq("tenant-a"),
                eq("user-42"),
                eq("203.0.113.10"),
                eq("JUnit"));
    }

    @Service
    static class AuditedProbeService {
        @Audited(action = "test.probe", resourceType = "probe", resourceId = "#id")
        public void probe(String id) {
            // no-op
        }
    }
}
