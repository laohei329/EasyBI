package com.easybi.server.mapper;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;

/** {@code bi_user_role} 关联写入。 */
public interface BiUserRoleMapper {

    @Insert("INSERT INTO bi_user_role (user_id, role_id) VALUES (#{userId}, #{roleId})")
    void insert(@Param("userId") String userId, @Param("roleId") String roleId);
}
