package com.imd.inventory.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Creates the initial administrator account once. The password is supplied
 * through APP_ADMIN_PASSWORD and stored as a BCrypt hash.
 */
@Component
public class AdminSeeder implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final String username;
	private final String password;
	private final String fullName;

	public AdminSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder,
			@Value("${app.admin.username:admin}") String username,
			@Value("${app.admin.password:}") String password,
			@Value("${app.admin.full-name:System Administrator}") String fullName) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.username = username;
		this.password = password;
		this.fullName = fullName;
	}

	@Override
	public void run(ApplicationArguments args) {
		if (!StringUtils.hasText(password)) {
			log.warn("APP_ADMIN_PASSWORD is not set; skipping administrator seeding");
			return;
		}
		if (userRepository.existsByUsernameIgnoreCase(username)) {
			log.debug("Administrator '{}' already exists; seeding skipped", username);
			return;
		}
		User admin = new User(username, passwordEncoder.encode(password), fullName, UserRole.ADMIN);
		userRepository.save(admin);
		log.info("Seeded administrator account '{}'", username);
	}
}
