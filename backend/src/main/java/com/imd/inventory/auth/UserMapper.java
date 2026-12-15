package com.imd.inventory.auth;

import com.imd.inventory.user.User;

public final class UserMapper {

	private UserMapper() {
	}

	public static UserResponse toResponse(User user) {
		return new UserResponse(user.getId(), user.getUsername(), user.getFullName(), user.getRole());
	}
}
