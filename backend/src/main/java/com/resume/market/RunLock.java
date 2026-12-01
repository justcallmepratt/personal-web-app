package com.resume.market;

/**
 * Runs a task only if no other instance of the API is running a task under the same name.
 *
 * <p>The in-process flag in {@link MarketResearchJob} keeps runs apart inside one instance.
 * This keeps them apart across instances, so a second replica never fetches the same
 * week from the listings API at the same time (practices review P5).
 */
public interface RunLock {

    /**
     * Runs {@code task} while holding the lock {@code name}, and returns true. Returns false
     * without running it when another holder has the lock. Never waits for the lock.
     */
    boolean runExclusively(String name, Runnable task);

    /** No coordination: for a single instance, and for tests. */
    RunLock NONE = (name, task) -> {
        task.run();
        return true;
    };
}
