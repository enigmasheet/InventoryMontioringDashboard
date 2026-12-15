package com.imd.inventory.auth;

import com.imd.inventory.security.JwtService;
import com.imd.inventory.security.JwtService.IssuedToken;
import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

	private final AuthenticationManager authenticationManager;
	private final UserRepository userRepository;
	private final JwtService jwtService;

	public AuthService(AuthenticationManager authenticationManager, UserRepository userRepository,
			JwtService jwtService) {
		this.authenticationManager = authenticationManager;
		this.userRepository = userRepository;
		this.jwtService = jwtService;
	}

	@Transactional(readOnly = true)
	public LoginResponse login(LoginRequest request) {
		Authentication authentication;
		try {
			authentication = authenticationManager.authenticate(
					new UsernamePasswordAuthenticationToken(request.username(), request.password()));
		} catch (AuthenticationException ex) {
			throw new InvalidCredentialsException();
		}

		User user = userRepository.findByUsername(authentication.getName())
				.orElseThrow(InvalidCredentialsException::new);
		IssuedToken token = jwtService.issue(user);
		return new LoginResponse(token.value(), "Bearer", token.expiresInSeconds(), UserMapper.toResponse(user));
	}

	@Transactional(readOnly = true)
	public UserResponse currentUser(String username) {
		return userRepository.findByUsername(username)
				.map(UserMapper::toResponse)
				.orElseThrow(InvalidCredentialsException::new);
	}
}
