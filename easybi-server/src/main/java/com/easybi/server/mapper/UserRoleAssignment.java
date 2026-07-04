package com.easybi.server.mapper;

/** {@code bi_user_role} 行，用于批量加载用户角色。 */
public class UserRoleAssignment {

    private String userId;
    private String roleId;

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getRoleId() {
        return roleId;
    }

    public void setRoleId(String roleId) {
        this.roleId = roleId;
    }
}
