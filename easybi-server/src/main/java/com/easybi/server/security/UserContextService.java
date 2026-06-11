package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiUserMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class UserContextService {

    private final BiUserMapper userMapper;
    private final ObjectMapper objectMapper;

    public UserContextService(BiUserMapper userMapper, ObjectMapper objectMapper) {
        this.userMapper = userMapper;
        this.objectMapper = objectMapper;
    }

    public JsonNode currentDataScope() {
        EasyBiUserDetails details = currentUser();
        if (details == null || details.isSkipRowLevel()) {
            return null;
        }
        if (details.getDataScopeJson() != null && !details.getDataScopeJson().isBlank()) {
            return parseDataScope(details.getDataScopeJson());
        }
        BiUser user = userMapper.selectById(details.getUserId());
        if (user == null || user.getDataScope() == null || user.getDataScope().isBlank()) {
            return null;
        }
        return parseDataScope(user.getDataScope());
    }

    private JsonNode parseDataScope(String json) {
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            throw new BizException(403, "Invalid user data scope configuration");
        }
    }

    public boolean skipRowLevel() {
        EasyBiUserDetails details = currentUser();
        return details != null && details.isSkipRowLevel();
    }

    public String currentUserId() {
        EasyBiUserDetails details = currentUser();
        return details != null ? details.getUserId() : "__anonymous__";
    }

    public String currentTenantId() {
        EasyBiUserDetails details = currentUser();
        if (details != null && details.getTenantId() != null && !details.getTenantId().isBlank()) {
            return details.getTenantId();
        }
        return com.easybi.common.EasyBIConstants.DEFAULT_TENANT_ID;
    }

    private EasyBiUserDetails currentUser() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails d) {
            return d;
        }
        return null;
    }
}
