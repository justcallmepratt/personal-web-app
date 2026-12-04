package com.resume.persistence;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

import javax.sql.DataSource;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Flyway against a real PostgreSQL, in the two situations it will meet
 * (docs/MIGRATIONS_PLAN.md):
 *
 * <ul>
 *   <li>A new, empty database: the application starts with Flyway on, V1 builds the
 *       schema, and Hibernate's {@code validate} accepts it.</li>
 *   <li>An existing database built from {@code supabase/init.sql}, like production today:
 *       switching Flyway on records V1 as the baseline and runs nothing.</li>
 * </ul>
 *
 * <p>In both, every table in {@code public}, Flyway's history table included, has row
 * level security on. Needs Docker; skipped without it, and CI fails if it is skipped.
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = {
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.PostgreSQLDialect",
        "spring.datasource.driver-class-name=org.postgresql.Driver",
        "jwt.secret=test-secret-key-min-256-bits-long-aaaaaaaaaaaaaaaaaaa",
        "contact.notify-to=",
        "spring.mail.host=localhost",
        "spring.mail.port=25"
})
@ActiveProfiles("postgres-it")
class PostgresFlywayTest {

    private static final Path INIT_SQL = Path.of("..", "supabase", "init.sql").toAbsolutePath().normalize();
    private static final String TABLES_WITHOUT_RLS =
            "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace "
                    + "where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity order by 1";

    /** Empty: the application's own datasource. Flyway builds the schema at startup. */
    @Container
    static final PostgreSQLContainer EMPTY = postgres();

    /** Built from init.sql by the image's entrypoint, as production was. */
    @Container
    static final PostgreSQLContainer EXISTING = postgres()
            .withCopyFileToContainer(MountableFile.forHostPath(INIT_SQL), "/docker-entrypoint-initdb.d/init.sql");

    private static PostgreSQLContainer postgres() {
        return new PostgreSQLContainer(
                DockerImageName.parse(System.getProperty("postgres.image", "postgres:15-alpine"))
                        .asCompatibleSubstituteFor("postgres"))
                .withDatabaseName("postgres")
                .withUsername("postgres")
                .withPassword("postgres");
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", EMPTY::getJdbcUrl);
        registry.add("spring.datasource.username", EMPTY::getUsername);
        registry.add("spring.datasource.password", EMPTY::getPassword);
    }

    @Autowired DataSource dataSource;

    /** The same settings as application.yml, outside Spring, for a database of our choosing. */
    private static Flyway flyway(PostgreSQLContainer db) {
        return Flyway.configure()
                .dataSource(db.getJdbcUrl(), db.getUsername(), db.getPassword())
                .locations("classpath:db/migration")
                .schemas("public")
                .baselineOnMigrate(true)
                .baselineVersion("1")
                .load();
    }

    private static JdbcTemplate jdbc(PostgreSQLContainer db) {
        return new JdbcTemplate(new DriverManagerDataSource(db.getJdbcUrl(), db.getUsername(), db.getPassword()));
    }

    @Test
    void onAnEmptyDatabase_v1BuildsASchemaHibernateAccepts_withRlsOnEveryTable() {
        // The context started, so Flyway ran and Hibernate's validate passed.
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

        List<Map<String, Object>> history = jdbc.queryForList(
                "select version, type, success from flyway_schema_history where version is not null order by installed_rank");
        assertThat(history).hasSize(1);
        assertThat(history.get(0)).containsEntry("version", "1").containsEntry("type", "SQL").containsEntry("success", true);

        assertThat(jdbc.queryForList(TABLES_WITHOUT_RLS, String.class)).isEmpty();
        assertThat(jdbc.queryForList("select tablename from pg_tables where schemaname = 'public'", String.class))
                .contains("profile", "projects", "experience", "messages", "content_suggestions",
                        "market_research_runs", "market_role_totals", "market_skill_counts", "flyway_schema_history");

        // A restart runs nothing new.
        assertThat(flyway(EMPTY).migrate().migrationsExecuted).isZero();
    }

    @Test
    void onADatabaseBuiltFromInitSql_switchingFlywayOn_recordsTheBaselineAndRunsNothing() {
        JdbcTemplate jdbc = jdbc(EXISTING);
        assertThat(jdbc.queryForObject(
                "select count(*) from pg_tables where schemaname = 'public' and tablename = 'flyway_schema_history'",
                Integer.class)).as("no Flyway history before the switch").isZero();

        MigrateResult first = flyway(EXISTING).migrate();

        assertThat(first.migrationsExecuted).isZero();
        assertThat(jdbc.queryForList("select version, type from flyway_schema_history order by installed_rank"))
                .singleElement()
                .satisfies(row -> assertThat(row).containsEntry("version", "1").containsEntry("type", "BASELINE"));
        assertThat(jdbc.queryForList(TABLES_WITHOUT_RLS, String.class)).isEmpty();

        // And the next start is a no-op too.
        assertThat(flyway(EXISTING).migrate().migrationsExecuted).isZero();
        flyway(EXISTING).validate();
    }
}
