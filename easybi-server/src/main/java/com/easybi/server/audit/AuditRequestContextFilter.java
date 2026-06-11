package com.easybi.server.audit;

import com.easybi.server.config.WebProperties;
import com.easybi.server.security.ClientIpResolver;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class AuditRequestContextFilter extends OncePerRequestFilter {

    private final ClientIpResolver clientIpResolver;

    public AuditRequestContextFilter(ObjectProvider<ClientIpResolver> clientIpResolver,
                                     ObjectProvider<WebProperties> webProperties) {
        this.clientIpResolver = clientIpResolver.getIfAvailable(
                () -> new ClientIpResolver(webProperties.getIfAvailable(() -> new WebProperties(List.of(), List.of(), List.of()))));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        try {
            AuditRequestContext.set(clientIpResolver.resolve(request), truncate(request.getHeader("User-Agent"), 500));
            filterChain.doFilter(request, response);
        } finally {
            AuditRequestContext.clear();
        }
    }

    private static String truncate(String value, int max) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
