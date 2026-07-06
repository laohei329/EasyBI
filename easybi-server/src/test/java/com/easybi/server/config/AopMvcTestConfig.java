package com.easybi.server.config;

import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.security.RequireAclManageAspect;
import com.easybi.server.security.RequireAclSubjectsListAspect;
import com.easybi.server.security.RequirePermissionAspect;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.service.AclDirectoryService;
import org.mockito.Mockito;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

@TestConfiguration
@EnableAspectJAutoProxy(proxyTargetClass = true)
@Import({RequirePermissionAspect.class, RequireAclManageAspect.class, RequireAclSubjectsListAspect.class,
        com.easybi.server.security.AclManageAuthorization.class,
        com.easybi.server.security.AclManageResourceContextResolver.class})
public class AopMvcTestConfig {

    @Bean
    @Primary
    BiResourcePermissionMapper biResourcePermissionMapper() {
        return Mockito.mock(BiResourcePermissionMapper.class);
    }

    @Bean
    @Primary
    ResourceGuard resourceGuard() {
        return Mockito.mock(ResourceGuard.class);
    }

    @Bean
    @Primary
    ResourceAccessService resourceAccessService() {
        return Mockito.mock(ResourceAccessService.class);
    }

    @Bean
    @Primary
    AclDirectoryService aclDirectoryService() {
        return Mockito.mock(AclDirectoryService.class);
    }
}
