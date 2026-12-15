package com.imd.inventory.auth;

public record LoginResponse(String accessToken, String tokenType, long expiresInSeconds, UserResponse user) {

	public LoginResponse {
		if (tokenType == null) {
			tokenType = "Bearer";
		}
	}
}
