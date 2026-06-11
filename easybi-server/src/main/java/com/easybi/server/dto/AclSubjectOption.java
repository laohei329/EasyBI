package com.easybi.server.dto;

/** ACL 授权表单中的主体选项（用户或角色）。 */
public record AclSubjectOption(
        String subjectType,
        String subjectId,
        String label
) {
}
