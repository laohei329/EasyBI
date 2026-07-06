package com.easybi.server.controller;



import com.easybi.common.result.R;

import com.easybi.server.dto.AclSubjectsResponse;

import com.easybi.server.dto.ResourcePermissionRequest;

import com.easybi.server.dto.ResourcePermissionResponse;

import com.easybi.server.security.RequireAclManage;
import com.easybi.server.security.RequireAclSubjectsList;

import com.easybi.server.service.AclDirectoryService;

import com.easybi.server.service.ResourcePermissionService;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.*;



import java.util.List;



@RestController

@RequestMapping("/api/v1/permissions")

public class PermissionController {



    private final ResourcePermissionService permissionService;

    private final AclDirectoryService aclDirectoryService;



    public PermissionController(ResourcePermissionService permissionService,

                                AclDirectoryService aclDirectoryService) {

        this.permissionService = permissionService;

        this.aclDirectoryService = aclDirectoryService;

    }



    @GetMapping("/subjects")
    @RequireAclSubjectsList
    public R<AclSubjectsResponse> listSubjects(
            @RequestParam(required = false) String resourceType,
            @RequestParam(required = false) String resourceId) {
        return R.ok(aclDirectoryService.listSubjects(resourceType, resourceId));
    }



    @GetMapping

    @RequireAclManage(resourceTypeParam = "resourceType")

    public R<List<ResourcePermissionResponse>> list(

            @RequestParam String resourceType,

            @RequestParam String resourceId) {

        return R.ok(permissionService.list(resourceType, resourceId));

    }



    @PostMapping

    @RequireAclManage(resourceTypeParam = "request")

    public R<ResourcePermissionResponse> grant(@Valid @RequestBody ResourcePermissionRequest request) {

        return R.ok(permissionService.grant(request));

    }



    @DeleteMapping("/{id}")
    @RequireAclManage(permissionIdParam = "id")
    public R<Void> revoke(@PathVariable String id) {

        permissionService.revoke(id);

        return R.ok(null);

    }

}


