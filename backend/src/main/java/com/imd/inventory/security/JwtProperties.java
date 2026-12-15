package com.imd.inventory.security;

import java.time.Duration;
import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * JWT settings. The secret is a base64-encoded HMAC-SHA256 key of at least 256
 * bits. Startup fails fast when the secret is missing or too short.
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, String issuer, Duration expiration) {

	private static final int MINIMUM_KEY_BYTES = 32;

	public JwtProperties {
		if (secret == null || secret.isBlank()) {
			throw new IllegalStateException("JWT_SECRET must be set to a base64-encoded 256-bit key");
		}
		if (issuer == null || issuer.isBlank()) {
			issuer = "inventory-dashboard-api";
		}
		if (expiration == null || expiration.isZero() || expiration.isNegative()) {
			expiration = Duration.ofHours(8);
		}
		if (decode(secret).length < MINIMUM_KEY_BYTES) {
			throw new IllegalStateException("JWT_SECRET must decode to at least " + MINIMUM_KEY_BYTES + " bytes");
		}
	}

	public SecretKey secretKey() {
		return new SecretKeySpec(decode(secret), "HmacSHA256");
	}

	private static byte[] decode(String value) {
		try {
			return Base64.getDecoder().decode(value);
		} catch (IllegalArgumentException ex) {
			throw new IllegalStateException("JWT_SECRET must be valid base64", ex);
		}
	}
}
