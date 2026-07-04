package com.easybi.server.dto;

import java.util.List;

/** 匿名公开发布前校验结果（资源 manage ACL 可调）。 */
public record PublishReadinessResponse(List<String> issues) {
}
