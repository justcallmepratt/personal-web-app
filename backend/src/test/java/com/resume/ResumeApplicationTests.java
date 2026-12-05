package com.resume;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class ResumeApplicationTests {

	@Autowired
	private ApplicationContext context;

	@Test
	void contextLoads() {
	}

	/**
	 * Admin sign-in goes through JwtFilter, so the app needs no UserDetailsService. Without the
	 * exclusion on ResumeApplication, Spring Boot adds an in-memory user and logs its generated
	 * password at every start, which put a password in the Railway deploy log.
	 */
	@Test
	void noDefaultInMemoryUser() {
		assertThat(context.getBeanNamesForType(UserDetailsService.class)).isEmpty();
	}

}
