package com.resume.config;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The {@code test} profile holds a sample JWT secret and admin hash. It must live under
 * {@code src/test/resources}, or it ships inside the production JAR.
 */
class TestProfileNotPackagedTest {

    @Test
    void theTestProfileIsNotInTheMainResources() {
        assertThat(Files.exists(Path.of("src/main/resources/application-test.yml"))).isFalse();
        assertThat(Files.exists(Path.of("src/test/resources/application-test.yml"))).isTrue();
    }

    @Test
    void noTestProfileFileIsInTheCompiledMainClasses() {
        assertThat(Files.exists(Path.of("target/classes/application-test.yml"))).isFalse();
    }
}
