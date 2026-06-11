package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.TenantCreateRequest;
import com.easybi.server.dto.TenantUpdateRequest;
import com.easybi.server.entity.BiTenant;
import com.easybi.server.mapper.BiTenantMapper;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TenantServiceTest {

    @Mock
    BiTenantMapper tenantMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    TenantBootstrapService tenantBootstrapService;

    @InjectMocks
    TenantService tenantService;

    @Test
    void requireActive_notFound() {
        when(tenantMapper.selectById("missing")).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> tenantService.requireActive("missing"));
        assertEquals(400, ex.getCode());
    }

    @Test
    void requireActive_suspended() {
        BiTenant tenant = new BiTenant();
        tenant.setId("acme");
        tenant.setStatus("suspended");
        when(tenantMapper.selectById("acme")).thenReturn(tenant);
        BizException ex = assertThrows(BizException.class, () -> tenantService.requireActive("acme"));
        assertEquals(400, ex.getCode());
    }

    @Test
    void create_insertsTenantAndBootstrapsAdmin() {
        when(tenantMapper.selectById("acme")).thenReturn(null);
        when(tenantBootstrapService.bootstrapAdmin("acme", "admin", "secret1", null)).thenReturn("admin");
        TenantCreateRequest request = new TenantCreateRequest(
                "acme", "Acme Corp", "standard", "admin", "secret1", null);
        var result = tenantService.create(request);
        ArgumentCaptor<BiTenant> captor = ArgumentCaptor.forClass(BiTenant.class);
        verify(tenantMapper).insert(captor.capture());
        assertEquals("acme", captor.getValue().getId());
        assertEquals("admin", result.adminUsername());
        verify(tenantBootstrapService).bootstrapAdmin("acme", "admin", "secret1", null);
    }

    @Test
    void create_duplicateConflict() {
        BiTenant existing = new BiTenant();
        existing.setId("acme");
        when(tenantMapper.selectById("acme")).thenReturn(existing);
        BizException ex = assertThrows(BizException.class,
                () -> tenantService.create(new TenantCreateRequest(
                        "acme", "Acme", null, "admin", "secret1", null)));
        assertEquals(409, ex.getCode());
    }

    @Test
    void update_patchesStatus() {
        BiTenant entity = new BiTenant();
        entity.setId("acme");
        entity.setName("Acme");
        entity.setStatus("active");
        when(tenantMapper.selectById("acme")).thenReturn(entity);
        tenantService.update("acme", new TenantUpdateRequest(null, "suspended", null));
        assertEquals("suspended", entity.getStatus());
        verify(tenantMapper).updateById(entity);
    }

    @Test
    void getCurrent_returnsActiveTenant() {
        when(userContextService.currentTenantId()).thenReturn("default");
        BiTenant entity = new BiTenant();
        entity.setId("default");
        entity.setName("Default Tenant");
        entity.setStatus("active");
        entity.setPlan("standard");
        when(tenantMapper.selectById("default")).thenReturn(entity);
        assertEquals("default", tenantService.getCurrent().id());
    }
}
