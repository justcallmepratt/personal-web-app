package com.resume;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

// Admin sign-in goes through JwtFilter, so Spring Boot's default in-memory user is unused.
// Left on, it logs a generated password at every start (ResumeApplicationTests checks it is off).
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class ResumeApplication {

	public static void main(String[] args) {
		SpringApplication.run(ResumeApplication.class, args);
	}

}
