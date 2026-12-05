# ── build stage ──────────────────────────────────────────────────────────────
FROM maven:3.9.9-amazoncorretto-21 AS build
WORKDIR /app

# Layer dependency downloads separately for better cache reuse
COPY pom.xml .
RUN mvn dependency:go-offline -B -q

COPY src ./src
RUN mvn clean package -DskipTests -B -q

# ── runtime stage ─────────────────────────────────────────────────────────────
FROM amazoncorretto:21-alpine AS runtime
WORKDIR /app

# Non-root user (12-factor: security)
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

COPY --from=build --chown=appuser:appgroup /app/target/*.jar app.jar

EXPOSE 8080

# Fixed, small heap. Railway bills memory actually used, and its container limit is
# the plan maximum, so a percentage of it lets the heap grow far past what this API
# needs. Serial GC has the smallest footprint for one small service. The JVM reads
# JAVA_TOOL_OPTIONS itself, so a service variable of that name overrides these.
ENV JAVA_TOOL_OPTIONS="-Xms64m -Xmx256m -XX:+UseSerialGC"

# Fast entropy + exec form for proper SIGTERM handling
ENTRYPOINT ["java", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
