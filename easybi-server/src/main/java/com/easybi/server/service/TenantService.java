package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.EasyBIConstants;
import com.easybi.common.exception.BizException;
import com.easybi.server.dto.TenantCreateRequest;
import com.easybi.server.dto.TenantCreateResponse;
import com.easybi.server.dto.TenantPublicResponse;
import com.easybi.server.dto.TenantResponse;
import com.easybi.server.dto.TenantUpdateRequest;
import com.easybi.server.entity.BiTenant;
import com.easybi.server.mapper.BiTenantMapper;
import com.easybi.server.audit.Audited;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class TenantService {

    private final BiTenantMapper tenantMapper;
    private final UserContextService userContextService;
    private final TenantBootstrapService tenantBootstrapService;

    public TenantService(BiTenantMapper tenantMapper,
                         UserContextService userContextService,
                         TenantBootstrapService tenantBootstrapService) {
        this.tenantMapper = tenantMapper;
        this.userContextService = userContextService;
        this.tenantBootstrapService = tenantBootstrapService;
    }

    public List<TenantResponse> listAll() {
        return tenantMapper.selectList(new LambdaQueryWrapper<BiTenant>()
                        .orderByAsc(BiTenant::getId))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public List<TenantPublicResponse> listActivePublic() {
        return tenantMapper.selectList(new LambdaQueryWrapper<BiTenant>()
                        .eq(BiTenant::getStatus, "active")
                        .orderByAsc(BiTenant::getId))
                .stream()
                .map(t -> new TenantPublicResponse(t.getId(), t.getName()))
                .toList();
    }

    public TenantResponse getCurrent() {
        return toResponse(requireActive(userContextService.currentTenantId()));
    }

    public TenantResponse getById(String id) {
        BiTenant entity = tenantMapper.selectById(id);
        if (entity == null) {
            throw new BizException(404, "Tenant not found");
        }
        return toResponse(entity);
    }

    /** 登录前校验租户存在且为 active。 */
    public BiTenant requireActive(String tenantId) {
        String id = tenantId != null && !tenantId.isBlank()
                ? tenantId.trim()
                : EasyBIConstants.DEFAULT_TENANT_ID;
        BiTenant entity = tenantMapper.selectById(id);
        if (entity == null) {
            throw new BizException(400, "Tenant not found or inactive");
        }
        if (!"active".equalsIgnoreCase(entity.getStatus())) {
            throw new BizException(400, "Tenant not found or inactive");
        }
        return entity;
    }

    @Transactional
    @Audited(action = "tenant.create", resourceType = "tenant", resourceId = "#request.id()")
    public TenantCreateResponse create(TenantCreateRequest request) {
        String id = request.id().trim();
        if (tenantMapper.selectById(id) != null) {
            throw new BizException(409, "Tenant already exists");
        }
        BiTenant entity = new BiTenant();
        entity.setId(id);
        entity.setName(request.name().trim());
        entity.setStatus("active");
        entity.setPlan(request.plan() != null && !request.plan().isBlank()
                ? request.plan().trim()
                : "standard");
        entity.setCreatedAt(LocalDateTime.now());
        entity.setUpdatedAt(LocalDateTime.now());
        tenantMapper.insert(entity);
        String adminUsername = tenantBootstrapService.bootstrapAdmin(
                id,
                request.adminUsername(),
                request.adminPassword(),
                request.adminDisplayName());
        return new TenantCreateResponse(toResponse(entity), adminUsername);
    }

    @Transactional
    @Audited(action = "tenant.update", resourceType = "tenant", resourceId = "#id")
    public TenantResponse update(String id, TenantUpdateRequest request) {
        BiTenant entity = tenantMapper.selectById(id);
        if (entity == null) {
            throw new BizException(404, "Tenant not found");
        }
        if (request.name() != null && !request.name().isBlank()) {
            entity.setName(request.name().trim());
        }
        if (request.status() != null && !request.status().isBlank()) {
            entity.setStatus(request.status().trim().toLowerCase());
        }
        if (request.plan() != null && !request.plan().isBlank()) {
            entity.setPlan(request.plan().trim());
        }
        entity.setUpdatedAt(LocalDateTime.now());
        tenantMapper.updateById(entity);
        return toResponse(entity);
    }

    private TenantResponse toResponse(BiTenant entity) {
        return new TenantResponse(
                entity.getId(),
                entity.getName(),
                entity.getStatus(),
                entity.getPlan(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
