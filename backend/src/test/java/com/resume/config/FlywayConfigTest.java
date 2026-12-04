package com.resume.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Flyway's settings, and the baseline migration, without a database. The behaviour against
 * a real PostgreSQL is in {@code PostgresFlywayTest}.
 */
class FlywayConfigTest {

    private static final Path INIT_SQL = Path.of("..", "supabase", "init.sql");
    private static final Path V1 = Path.of("src", "main", "resources", "db", "migration", "V1__baseline.sql");

    private static Properties applicationYml() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application.yml"));
        return yaml.getObject();
    }

    @Test
    void flywayIsOffUnlessTheEnvironmentTurnsItOn() {
        assertThat(applicationYml().getProperty("spring.flyway.enabled")).isEqualTo("${FLYWAY_ENABLED:false}");
    }

    @Test
    void anExistingDatabaseIsBaselinedAtV1_andOnlyThePublicSchemaIsTouched() {
        Properties p = applicationYml();
        assertThat(p.getProperty("spring.flyway.baseline-on-migrate")).isEqualTo("true");
        assertThat(p.getProperty("spring.flyway.baseline-version")).isEqualTo("1");
        assertThat(p.getProperty("spring.flyway.schemas")).isEqualTo("public");
        assertThat(p.getProperty("spring.flyway.locations")).isEqualTo("classpath:db/migration");
    }

    /**
     * Until init.sql is retired (MIGRATIONS_PLAN.md, PR 2), V1 must be exactly the schema
     * production was built from, or baseline-on-migrate would record a schema that isn't there.
     */
    @Test
    void theBaselineMigrationIsExactlyInitSql() throws Exception {
        assertThat(Files.readString(V1)).isEqualTo(Files.readString(INIT_SQL));
    }
}
