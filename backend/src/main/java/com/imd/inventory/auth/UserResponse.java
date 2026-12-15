package com.imd.inventory.auth;

import com.imd.inventory.user.UserRole;

public record UserResponse(Long id, String username, String fullName, UserRole role) {
}
