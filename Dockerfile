####
# All-in-one image for the "digitaler Kassenbeleg" project: bundles the main app
# (backend + frontend) and the dummy-kassa simulator (dummy-server + dummy-frontend)
# together with their own Postgres instance into a single container, so the whole
# thing can be shipped as one `docker save` tar and just work with `docker run`.
#
# Build:  docker build -t digitaler-kassenbeleg .
# Run:    docker run -p 4200:4200 -p 4201:4201 -p 8080:8080 -p 8081:8081 digitaler-kassenbeleg
#
# Ports:
#   4200 - main frontend (Angular)
#   4201 - dummy-kassa frontend (Angular)
#   8080 - main backend  (Quarkus)
#   8081 - dummy-kassa backend (Quarkus)
#
# Note: Postgres data lives inside the container's writable layer only - it is not
# persisted on the host and is reset whenever the container is recreated (not just
# restarted). This image is meant for demos/testing, not production deployment.
####

# ---------- backend (Quarkus) ----------
# Uses the prebuilt maven image (Maven preinstalled) rather than bootstrapping
# via mvnw - the wrapper's self-download-and-verify of the Maven distribution
# has proven unreliable on GitHub Actions runners (SHA-256 validation failures).
FROM maven:3.9.16-amazoncorretto-25-debian AS backend-build
WORKDIR /build
COPY backend/pom.xml ./
RUN mvn -B dependency:go-offline
COPY backend/src src
RUN mvn -B package -DskipTests

# ---------- dummy-server (Quarkus) ----------
FROM maven:3.9.16-amazoncorretto-25-debian AS dummy-server-build
WORKDIR /build
COPY dummy-kassa/dummy-server/pom.xml ./
RUN mvn -B dependency:go-offline
COPY dummy-kassa/dummy-server/src src
RUN mvn -B package -DskipTests

# ---------- frontend (Angular) ----------
FROM node:22-alpine AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npx ng build

# ---------- dummy-frontend (Angular) ----------
FROM node:22-alpine AS dummy-frontend-build
WORKDIR /build
COPY dummy-kassa/dummy-frontend/package.json dummy-kassa/dummy-frontend/package-lock.json ./
RUN npm ci
COPY dummy-kassa/dummy-frontend/ ./
RUN npx ng build

# ---------- final image ----------
FROM eclipse-temurin:25-jre-noble

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
       postgresql nginx supervisor curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=backend-build /build/target/quarkus-app /app/backend
COPY --from=dummy-server-build /build/target/quarkus-app /app/dummy-server

COPY --from=frontend-build /build/dist/frontend/browser /var/www/frontend
COPY --from=dummy-frontend-build /build/dist/dummy-frontend/browser /var/www/dummy-frontend

COPY backend/src/main/resources/import.sql /app/seed/import.sql

COPY docker/nginx.conf /etc/nginx/sites-enabled/default
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY docker/db-init.sh /app/db-init.sh
RUN chmod +x /app/db-init.sh

EXPOSE 4200 4201 8080 8081

CMD ["/usr/bin/supervisord", "-n", "-c", "/etc/supervisor/supervisord.conf"]
