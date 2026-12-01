package com.resume.market;

import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The lock on a database that is not PostgreSQL. The advisory-lock behaviour itself is
 * tested against a real PostgreSQL in {@code PostgresMarketResearchTest}.
 */
class PostgresRunLockTest {

    private static JdbcDataSource h2() {
        JdbcDataSource dataSource = new JdbcDataSource();
        dataSource.setURL("jdbc:h2:mem:runlock;DB_CLOSE_DELAY=-1");
        return dataSource;
    }

    @Test
    void onAnotherDatabase_theTaskJustRuns() {
        AtomicInteger runs = new AtomicInteger();

        assertThat(new PostgresRunLock(h2()).runExclusively("market-research", runs::incrementAndGet)).isTrue();
        assertThat(new PostgresRunLock(h2()).runExclusively("market-research", runs::incrementAndGet)).isTrue();

        assertThat(runs).hasValue(2);
    }

    @Test
    void whenNoConnectionCanBeOpened_itSaysWhichLock() {
        JdbcDataSource unreachable = new JdbcDataSource();
        unreachable.setURL("jdbc:h2:file:/nonexistent-dir/x;IFEXISTS=TRUE");

        assertThatThrownBy(() -> new PostgresRunLock(unreachable).runExclusively("market-research", () -> { }))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("market-research");
    }
}
