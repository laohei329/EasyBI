package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRole;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiRoleMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.mapper.BiUserRoleMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TenantBootstrapServiceTest {

    @Mock
    BiRoleMapper roleMapper;
    @Mock
    BiUserMapper userMapper;
    @Mock
    BiUserRoleMapper userRoleMapper;
    @Mock
    PasswordEncoder passwordEncoder;

    @InjectMocks
    TenantBootstrapService bootstrapService;

    @Test
    void bootstrapAdmin_createsRolesAndUser() {
        when(userMapper.selectOne(any())).thenReturn(null);
        when(passwordEncoder.encode("secret1")).thenReturn("hash");
        String username = bootstrapService.bootstrapAdmin("acme", "admin", "secret1", "Acme Admin");
        assertEquals("admin", username);
        verify(roleMapper).insert(org.mockito.ArgumentMatchers.argThat(
                (BiRole r) -> "acme-role-admin".equals(r.getId()) && "acme".equals(r.getTenantId())));
        verify(roleMapper).insert(org.mockito.ArgumentMatchers.argThat(
                (BiRole r) -> "acme-role-viewer".equals(r.getId())));
        ArgumentCaptor<BiUser> userCaptor = ArgumentCaptor.forClass(BiUser.class);
        verify(userMapper).insert(userCaptor.capture());
        assertEquals("acme", userCaptor.getValue().getTenantId());
        assertEquals("admin", userCaptor.getValue().getUsername());
        verify(userRoleMapper).insert(userCaptor.getValue().getId(), "acme-role-admin");
    }

    @Test
    void bootstrapAdmin_rejectsShortPassword() {
        BizException ex = assertThrows(BizException.class,
                () -> bootstrapService.bootstrapAdmin("acme", "admin", "123", null));
        assertEquals(400, ex.getCode());
    }
}
