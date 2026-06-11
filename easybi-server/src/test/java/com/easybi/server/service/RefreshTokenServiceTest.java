package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.easybi.server.entity.BiRefreshToken;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import com.easybi.server.mapper.BiRefreshTokenMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    @Mock
    private BiRefreshTokenMapper refreshTokenMapper;

    private RefreshTokenService service;

    @BeforeAll
    static void initMybatisPlusEntityCache() {
        TableInfoHelper.initTableInfo(
                new MapperBuilderAssistant(new MybatisConfiguration(), ""),
                BiRefreshToken.class);
    }

    @BeforeEach
    void setUp() {
        service = new RefreshTokenService(refreshTokenMapper);
    }

    @Test
    void revokeIfActiveReturnsTrueWhenRowUpdated() {
        when(refreshTokenMapper.update(isNull(), any(LambdaUpdateWrapper.class))).thenReturn(1);
        assertTrue(service.revokeIfActive("jti-1", "user-1"));
    }

    @Test
    void revokeIfActiveReturnsFalseWhenAlreadyRevoked() {
        when(refreshTokenMapper.update(isNull(), any(LambdaUpdateWrapper.class))).thenReturn(0);
        assertFalse(service.revokeIfActive("jti-1", "user-1"));
    }

    @Test
    void revokeAllForUserRevokesActiveTokens() {
        when(refreshTokenMapper.update(isNull(), any(LambdaUpdateWrapper.class))).thenReturn(2);
        service.revokeAllForUser("user-1");
        verify(refreshTokenMapper).update(isNull(), any(LambdaUpdateWrapper.class));
    }

    @Test
    void revokeAllForUserIgnoresBlankUserId() {
        service.revokeAllForUser("  ");
    }
}
