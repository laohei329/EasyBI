package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.dto.RoleOption;
import com.easybi.server.dto.UserCreateRequest;
import com.easybi.server.dto.UserResponse;
import com.easybi.server.dto.UserUpdateRequest;
import com.easybi.server.security.RequirePermission;
import com.easybi.server.service.UserAdminService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
@RequirePermission(Permissions.USER_MANAGE)
public class UserController {

    private final UserAdminService userAdminService;

    public UserController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping
    public R<List<UserResponse>> list() {
        return R.ok(userAdminService.list());
    }

    @GetMapping("/role-options")
    public R<List<RoleOption>> roleOptions() {
        return R.ok(userAdminService.listRoleOptions());
    }

    @GetMapping("/{id}")
    public R<UserResponse> get(@PathVariable("id") String id) {
        return R.ok(userAdminService.get(id));
    }

    @PostMapping
    public R<UserResponse> create(@Valid @RequestBody UserCreateRequest request) {
        return R.ok(userAdminService.create(request));
    }

    @PatchMapping("/{id}")
    public R<UserResponse> update(@PathVariable("id") String id,
                                  @Valid @RequestBody UserUpdateRequest request) {
        return R.ok(userAdminService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> disable(@PathVariable("id") String id) {
        userAdminService.disable(id);
        return R.ok(null);
    }
}
