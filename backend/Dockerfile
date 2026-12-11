# ---------- Stage 1: build ----------
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /workspace

# Copy the POM first so dependency downloads are cached between builds.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -q clean package -DskipTests

# ---------- Stage 2: run ----------
FROM eclipse-temurin:17-jre
WORKDIR /app

# Run as a non-root user.
RUN useradd --system --create-home appuser
COPY --from=build /workspace/target/app.jar app.jar
USER appuser

# Render's free tier has 512 MB of RAM, so cap the heap.
ENV JAVA_OPTS="-Xmx350m -XX:+UseSerialGC"

EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
