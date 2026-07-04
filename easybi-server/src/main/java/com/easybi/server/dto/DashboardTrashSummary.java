package com.easybi.server.dto;

import java.time.LocalDateTime;

public record DashboardTrashSummary(
        String id,
        String name,
        String description,
        int version,
        LocalDateTime deletedAt,
        /** 当前用户是否可恢复/彻底删除（资源 manage ACL） */
        boolean canResourceManage
) {
}
