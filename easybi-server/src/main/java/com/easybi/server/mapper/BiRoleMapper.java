package com.easybi.server.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.easybi.server.entity.BiRole;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/** {@code bi_role} 表 Mapper，含用户角色关联查询。 */
public interface BiRoleMapper extends BaseMapper<BiRole> {

    /** 通过 {@code bi_user_role} 查询用户拥有的角色。 */
    @Select("""
            SELECT r.* FROM bi_role r
            INNER JOIN bi_user_role ur ON ur.role_id = r.id
            WHERE ur.user_id = #{userId}
            """)
    List<BiRole> findByUserId(@Param("userId") String userId);
}
