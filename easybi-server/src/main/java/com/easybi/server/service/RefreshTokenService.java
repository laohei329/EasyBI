package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiRefreshToken;
import com.easybi.server.mapper.BiRefreshTokenMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
public class RefreshTokenService {

    private final BiRefreshTokenMapper refreshTokenMapper;

    public RefreshTokenService(BiRefreshTokenMapper refreshTokenMapper) {
        this.refreshTokenMapper = refreshTokenMapper;
    }

    @Transactional
    public void register(String jti, String userId, String tenantId, Instant expiresAt) {
        BiRefreshToken entity = new BiRefreshToken();
        entity.setJti(jti);
        entity.setUserId(userId);
        entity.setTenantId(tenantId != null ? tenantId : "default");
        entity.setExpiresAt(LocalDateTime.ofInstant(expiresAt, ZoneOffset.UTC));
        entity.setRevoked(false);
        entity.setCreatedAt(LocalDateTime.now());
        refreshTokenMapper.insert(entity);
    }

    public void requireActive(String jti, String userId) {
        BiRefreshToken token = refreshTokenMapper.selectOne(new LambdaQueryWrapper<BiRefreshToken>()
                .eq(BiRefreshToken::getJti, jti)
                .eq(BiRefreshToken::getUserId, userId));
        if (token == null || Boolean.TRUE.equals(token.getRevoked())) {
            throw new BizException(401, "Invalid refresh token");
        }
        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BizException(401, "Refresh token expired");
        }
    }

    @Transactional
    public boolean revokeIfActive(String jti, String userId) {
        int updated = refreshTokenMapper.update(null, new LambdaUpdateWrapper<BiRefreshToken>()
                .eq(BiRefreshToken::getJti, jti)
                .eq(BiRefreshToken::getUserId, userId)
                .eq(BiRefreshToken::getRevoked, false)
                .gt(BiRefreshToken::getExpiresAt, LocalDateTime.now())
                .set(BiRefreshToken::getRevoked, true));
        return updated > 0;
    }

    @Transactional
    public void revoke(String jti) {
        refreshTokenMapper.update(null, new LambdaUpdateWrapper<BiRefreshToken>()
                .eq(BiRefreshToken::getJti, jti)
                .set(BiRefreshToken::getRevoked, true));
    }

    /** 撤销用户全部未过期 Refresh（登出、改密、重新登录时关闭会话劫持窗口）。 */
    @Transactional
    public void revokeAllForUser(String userId) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        refreshTokenMapper.update(null, new LambdaUpdateWrapper<BiRefreshToken>()
                .eq(BiRefreshToken::getUserId, userId)
                .eq(BiRefreshToken::getRevoked, false)
                .set(BiRefreshToken::getRevoked, true));
    }
}
