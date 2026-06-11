package com.easybi.server.dto;

import java.util.List;

public record AclSubjectsResponse(
        List<AclSubjectOption> users,
        List<AclSubjectOption> roles
) {
}
