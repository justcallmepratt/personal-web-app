package com.resume.market;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * A {@link RunLock} backed by a PostgreSQL session-level advisory lock.
 *
 * <p>The lock lives as long as the database session that took it, so this holds one pooled
 * connection for the whole run and releases the lock on that same connection. If the
 * release fails, the connection is aborted rather than returned to the pool: a pooled
 * session that still held the lock would block every later run.
 *
 * <p>Session locks need a session-mode connection. The Supabase session pooler (port 5432)
 * and a direct connection both work; a transaction-mode pooler (port 6543) would not.
 *
 * <p>On any other database (the H2 test profile) there is only one instance, so the task
 * just runs.
 */
@Component
public class PostgresRunLock implements RunLock {
    private static final Logger log = LoggerFactory.getLogger(PostgresRunLock.class);

    private final DataSource dataSource;

    public PostgresRunLock(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public boolean runExclusively(String name, Runnable task) {
        try (Connection connection = dataSource.getConnection()) {
            if (!"PostgreSQL".equals(connection.getMetaData().getDatabaseProductName())) {
                task.run();
                return true;
            }
            if (!call(connection, "SELECT pg_try_advisory_lock(hashtext(?))", name)) return false;
            try {
                task.run();
            } finally {
                release(connection, name);
            }
            return true;
        } catch (SQLException e) {
            throw new IllegalStateException("The run lock '" + name + "' could not be taken", e);
        }
    }

    private static void release(Connection connection, String name) throws SQLException {
        boolean released;
        try {
            released = call(connection, "SELECT pg_advisory_unlock(hashtext(?))", name);
        } catch (SQLException e) {
            released = false;
        }
        if (!released) {
            log.error("The run lock '{}' could not be released; closing its database session to free it", name);
            connection.abort(Runnable::run);
        }
    }

    private static boolean call(Connection connection, String sql, String name) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, name);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() && result.getBoolean(1);
            }
        }
    }
}
