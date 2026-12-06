FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre-alpine
# Usuario sin privilegios: el proceso no se ejecuta como root dentro del contenedor
RUN addgroup -S app && adduser -S -G app -H -h /app app \
    && mkdir -p /app/logs && chown app:app /app/logs
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
USER app
# El registro de auditoría se escribe en /app/logs (volumen persistente)
ENV AUDIT_LOG_FILE=/app/logs/auditoria.log
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
    CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Djava.io.tmpdir=/tmp", "-jar", "app.jar"]
