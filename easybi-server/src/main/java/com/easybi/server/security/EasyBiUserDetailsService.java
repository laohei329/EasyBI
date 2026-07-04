package com.easybi.server.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiUserMapper;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class EasyBiUserDetailsService implements UserDetailsService {

    private final BiUserMapper userMapper;
    private final LiveSessionAuthorityService liveSessionAuthorityService;

    public EasyBiUserDetailsService(BiUserMapper userMapper,
                                    LiveSessionAuthorityService liveSessionAuthorityService) {
        this.userMapper = userMapper;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
    }

    @Override
    public UserDetails loadUserByUsername(String principal) throws UsernameNotFoundException {
        if (principal == null || principal.isBlank()) {
            throw new UsernameNotFoundException("User not found");
        }
        BiUser user = userMapper.selectOne(new LambdaQueryWrapper<BiUser>()
                .eq(BiUser::getUsername, principal.trim()));
        if (user == null) {
            throw new UsernameNotFoundException("User not found: " + principal);
        }
        return liveSessionAuthorityService.resolveUserDetails(user);
    }

    public UserDetails loadUserById(String userId) throws UsernameNotFoundException {
        BiUser user = userMapper.selectById(userId);
        if (user == null) {
            throw new UsernameNotFoundException("User not found: " + userId);
        }
        return liveSessionAuthorityService.resolveUserDetails(user);
    }
}
