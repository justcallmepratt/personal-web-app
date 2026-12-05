package com.resume.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The limits keep bcrypt and the limiter's keys off attacker-sized input; bcrypt reads only 72 bytes anyway. */
public record LoginRequest(@NotBlank @Size(max = 100) String username,
                           @NotBlank @Size(max = 256) String password) {}
