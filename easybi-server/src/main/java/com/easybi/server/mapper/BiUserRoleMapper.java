package com.easybi.server.mapper;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
/** {@code bi_user_role} 关联表 Mapper。 */
public interface BiUserRoleMapper {

    @Insert("INSERT INTO bi_user_role (user_id, role_id) VALUES (#{userId}, #{roleId})")
    void insert(@Param("userId") String userId, @Param("roleId") String roleId);

    @org.apache.ibatis.annotations.Delete("DELETE FROM bi_user_role WHERE user_id = #{userId}")
    void deleteByUserId(@Param("userId") String userId);

    @Select("SELECT role_id FROM bi_user_role WHERE user_id = #{userId}")
    List<String> findRoleIdsByUserId(@Param("userId") String userId);

    @Select("""
            <script>
            SELECT user_id, role_id FROM bi_user_role
            WHERE user_id IN
            <foreach item="userId" collection="userIds" open="(" separator="," close=")">#{userId}</foreach>
            </script>
            """)
    List<UserRoleAssignment> findAssignmentsByUserIds(@Param("userIds") List<String> userIds);

    @Select("SELECT user_id FROM bi_user_role WHERE role_id = #{roleId}")
    List<String> findUserIdsByRoleId(@Param("roleId") String roleId);

    @Select("SELECT COUNT(*) FROM bi_user_role WHERE role_id = #{roleId}")
    long countByRoleId(@Param("roleId") String roleId);

    @Select("""
            SELECT COUNT(DISTINCT u.id) FROM bi_user u
            INNER JOIN bi_user_role ur ON u.id = ur.user_id
            WHERE ur.role_id = #{roleId} AND u.status = 'active'
            """)
    long countActiveUsersByRoleId(@Param("roleId") String roleId);
}
