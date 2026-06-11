package com.easybi.server.audit;

import com.easybi.common.exception.BizException;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.LoginRequest;
import com.easybi.server.dto.PublishResponse;
import com.easybi.server.dto.ResourcePermissionResponse;
import com.easybi.server.dto.TenantCreateResponse;
import com.easybi.server.dto.TenantResponse;
import com.easybi.server.dto.VersionResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.OperationAuditService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardEvaluationContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Aspect
@Component
public class AuditedAspect {

    private final OperationAuditService operationAuditService;
    private final UserContextService userContextService;
    private final ObjectMapper objectMapper;
    private final ExpressionParser spel = new SpelExpressionParser();

    public AuditedAspect(OperationAuditService operationAuditService,
                         UserContextService userContextService,
                         ObjectMapper objectMapper) {
        this.operationAuditService = operationAuditService;
        this.userContextService = userContextService;
        this.objectMapper = objectMapper;
    }

    @Around("@annotation(audited)")
    public Object around(ProceedingJoinPoint joinPoint, Audited audited) throws Throwable {
        MethodSignature signature = (MethodSignature) joinPoint.getSignature();
        StandardEvaluationContext context = buildContext(signature.getParameterNames(), joinPoint.getArgs());
        String resourceType = evalString(audited.resourceType(), context);
        String resourceId = audited.resourceId().contains("#result")
                ? ""
                : evalString(audited.resourceId(), context);
        String clientIp = AuditRequestContext.ip();
        String userAgent = AuditRequestContext.userAgent();
        ActorContext actor = captureActor();
        try {
            Object result = joinPoint.proceed();
            context.setVariable("result", result);
            resourceType = resolveAfterProceed(audited.resourceType(), resourceType, context);
            resourceId = resolveAfterProceed(audited.resourceId(), resourceId, context);
            LoginContext loginCtx = resolveLoginContext(joinPoint.getArgs(), result);
            ActorContext effective = loginCtx != null
                    ? new ActorContext(loginCtx.tenantId(), loginCtx.userId())
                    : actor;
            if (loginCtx != null && resourceId.isBlank()) {
                resourceId = loginCtx.username();
            }
            logAudit(audited.action(), resourceType, resourceId, buildDetail(result), true, null,
                    effective, clientIp, userAgent);
            return result;
        } catch (Throwable ex) {
            if (audited.logOnFailure()) {
                String error = ex instanceof BizException biz ? biz.getMessage() : ex.getMessage();
                ActorContext effective = actor;
                LoginRequest loginRequest = findLoginRequest(joinPoint.getArgs());
                if (loginRequest != null) {
                    effective = new ActorContext(null, null);
                    if (resourceId.isBlank()) {
                        resourceId = loginRequest.username();
                    }
                }
                logAudit(audited.action(), resourceType, resourceId, null, false, error,
                        effective, clientIp, userAgent);
            }
            throw ex;
        }
    }

    private void logAudit(String action,
                          String resourceType,
                          String resourceId,
                          String detail,
                          boolean success,
                          String error,
                          ActorContext actor,
                          String ip,
                          String userAgent) {
        operationAuditService.logOperation(
                action,
                resourceType,
                resourceId,
                detail,
                success,
                error,
                actor.tenantId(),
                actor.userId(),
                ip,
                userAgent);
    }

    /** 在请求线程捕获操作者，避免 {@code @Async} 丢失 SecurityContext。 */
    private ActorContext captureActor() {
        try {
            return new ActorContext(userContextService.currentTenantId(), userContextService.currentUserId());
        } catch (Exception e) {
            return new ActorContext(null, null);
        }
    }

    /** SpEL 含 {@code #result} 时在 proceed 后解析（如 permission.revoke）。 */
    private String resolveAfterProceed(String expression, String current, StandardEvaluationContext context) {
        if (expression == null || expression.isBlank()) {
            return current != null ? current : "";
        }
        if (expression.contains("#result")) {
            return evalString(expression, context);
        }
        if (current != null && !current.isBlank()) {
            return current;
        }
        return evalString(expression, context);
    }

    private StandardEvaluationContext buildContext(String[] paramNames, Object[] args) {
        StandardEvaluationContext context = new StandardEvaluationContext();
        if (paramNames != null) {
            for (int i = 0; i < paramNames.length; i++) {
                context.setVariable(paramNames[i], args[i]);
            }
        }
        return context;
    }

    private String evalString(String expression, StandardEvaluationContext context) {
        if (expression == null || expression.isBlank()) {
            return "";
        }
        if (!expression.contains("#")) {
            return expression;
        }
        Object value = spel.parseExpression(expression).getValue(context);
        return value != null ? String.valueOf(value) : "";
    }

    private String buildDetail(Object result) {
        if (result == null) {
            return null;
        }
        try {
            Map<String, Object> detail = new LinkedHashMap<>();
            if (result instanceof VersionResponse v) {
                detail.put("version", v.version());
                if (v.id() != null) {
                    detail.put("dashboardId", v.id());
                }
            } else if (result instanceof PublishResponse p) {
                detail.put("version", p.version());
                detail.put("published", true);
            } else if (result instanceof ResourcePermissionResponse p) {
                detail.put("subjectType", p.subjectType());
                detail.put("subjectId", p.subjectId());
                detail.put("permission", p.permission());
            } else if (result instanceof AuthResult auth) {
                detail.put("roles", auth.session().roles());
            } else if (result instanceof TenantCreateResponse created) {
                detail.put("adminUsername", created.adminUsername());
                if (created.tenant() != null) {
                    detail.put("plan", created.tenant().plan());
                }
            } else if (result instanceof TenantResponse tenant) {
                detail.put("status", tenant.status());
                detail.put("plan", tenant.plan());
            }
            if (detail.isEmpty()) {
                return null;
            }
            return objectMapper.writeValueAsString(detail);
        } catch (Exception e) {
            return null;
        }
    }

    private LoginContext resolveLoginContext(Object[] args, Object result) {
        if (!(result instanceof AuthResult auth)) {
            return null;
        }
        LoginRequest request = findLoginRequest(args);
        String tenantId = auth.session().tenantId() != null && !auth.session().tenantId().isBlank()
                ? auth.session().tenantId().trim()
                : "default";
        var authn = SecurityContextHolder.getContext().getAuthentication();
        String userId = authn != null && authn.getPrincipal() instanceof EasyBiUserDetails d
                ? d.getUserId()
                : null;
        String username = auth.session().username();
        return new LoginContext(tenantId, userId, username);
    }

    private LoginRequest findLoginRequest(Object[] args) {
        if (args == null) {
            return null;
        }
        for (Object arg : args) {
            if (arg instanceof LoginRequest request) {
                return request;
            }
        }
        return null;
    }

    private record ActorContext(String tenantId, String userId) {
    }

    private record LoginContext(String tenantId, String userId, String username) {
    }
}
