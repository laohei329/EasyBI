package com.easybi.server.service;

import com.easybi.server.config.JwtProperties;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.ActiveAccessTokenService;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtTokenProvider;
import com.easybi.server.security.LiveSessionAuthorityService;
import com.easybi.server.security.SeedCredentials;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

/** 签发 Cookie JWT 并组装 {@link AuthSessionResponse}。 */
@Service
public class SessionTokenIssuer {

    private final JwtTokenProvider jwtTokenProvider;
    private final JwtProperties jwtProperties;
    private final BiUserMapper userMapper;
    private final LiveSessionAuthorityService liveSessionAuthorityService;
    private final ActiveAccessTokenService activeAccessTokenService;
    private final RefreshTokenService refreshTokenService;

    public SessionTokenIssuer(JwtTokenProvider jwtTokenProvider,
                              JwtProperties jwtProperties,
                              BiUserMapper userMapper,
                              LiveSessionAuthorityService liveSessionAuthorityService,
                              ActiveAccessTokenService activeAccessTokenService,
                              RefreshTokenService refreshTokenService) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.jwtProperties = jwtProperties;
        this.userMapper = userMapper;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
        this.activeAccessTokenService = activeAccessTokenService;
        this.refreshTokenService = refreshTokenService;
    }

    public AuthResult issue(EasyBiUserDetails userDetails, BiUser user) {
        EasyBiUserDetails liveDetails = liveSessionAuthorityService.resolveAndRefreshContext(userDetails.getUserId());
        List<String> roles = liveDetails.getRoles();
        List<String> permissions = liveDetails.getPermissions();
        String tenantId = liveDetails.getTenantId() != null ? liveDetails.getTenantId() : "default";
        String accessJti = UUID.randomUUID().toString();
        String refreshJti = UUID.randomUUID().toString();
        String accessToken = jwtTokenProvider.createAccessToken(
                liveDetails.getUserId(), liveDetails.getUsername(), tenantId, accessJti);
        String refreshToken = jwtTokenProvider.createRefreshToken(
                liveDetails.getUserId(), liveDetails.getUsername(), tenantId, refreshJti);
        activeAccessTokenService.setActiveJti(
                liveDetails.getUserId(), accessJti, jwtProperties.accessExpirationMinutes());
        refreshTokenService.register(refreshJti, liveDetails.getUserId(), tenantId, jwtTokenProvider.refreshTokenExpiry());

        if (user == null) {
            user = userMapper.selectById(userDetails.getUserId());
        }
        boolean mustChangePassword = user != null && SeedCredentials.isSeedPassword(user.getPasswordHash());
        String displayName = user != null && user.getDisplayName() != null
                ? user.getDisplayName()
                : liveDetails.getUsername();
        AuthSessionResponse session = new AuthSessionResponse(
                "Bearer",
                jwtProperties.accessExpirationMinutes() * 60L,
                liveDetails.getUsername(),
                displayName,
                tenantId,
                roles,
                permissions,
                mustChangePassword,
                List.of());
        return new AuthResult(session, accessToken, refreshToken);
    }
}
