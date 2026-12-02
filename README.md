# Digitaler Kassenbeleg – Diplomarbeit mit BMD Systemhaus GesmbH Steyr

## Über das Projekt

Dieses Projekt entstand im Rahmen einer Diplomarbeit in Zusammenarbeit mit dem BMD Systemhaus GesmbH Steyr. Ziel ist es, den klassischen Papier-Kassenbeleg durch einen digitalen Beleg zu ersetzen:

Beim Bezahlen an der Kasse wird ein QR-Code auf dem Beleg gedruckt bzw. angezeigt. Scannt der Kunde diesen Code mit seinem Smartphone, öffnet sich eine Webapp, in der die Rechnung digital dargestellt wird. Dort können sie ihn anschließend bequem über WhatsApp oder E-Mail an sich selbst oder andere weiterleiten oder abspeichern. Zusätzlich können Kassenbetreiber ihren Beleg individuell gestalten (z. B. Layout/Design anpassen).

## Technologien

| Bereich   | Technologie                     |
|-----------|----------------------------------|
| Backend   | Java, Quarkus                    |
| Frontend  | Angular                          |
| Datenbank | PostgreSQL 16                    |
| Sonstiges | Docker (lokale DB-Instanz)        |

## Diplomarbeitsteam

### Simone Sperrer
Verantwortlich für:
* Frontend

### Miriam Gnadlinger
Verantwortlich für:
* Backend

## Voraussetzungen

Um das Projekt lokal auszuführen, werden folgende Tools benötigt:

* **Docker** – zum Starten der lokalen PostgreSQL-Datenbank
* **Java & Maven** (bzw. das mitgelieferte `mvnw`) – zum Starten des Quarkus-Backends
* **Node.js & npm** – zur Verwaltung der Frontend-Abhängigkeiten
* **Angular CLI** (`ng`) – zum Starten des Angular-Frontends

## Starten der Applikation (lokal)

Die Hauptanwendung besteht aus einer PostgreSQL-Datenbank, einem Quarkus-Backend und einem Angular-Frontend.

### Postgres

Startet eine lokale PostgreSQL-Datenbank in einem Docker-Container. Benutzer, Passwort und Datenbankname sind für die lokale Entwicklung fix vorgegeben (`receipt` / `receipt`).

```bash
docker run --name kassenbeleg-db -e POSTGRES_USER=receipt -e POSTGRES_PASSWORD=receipt -e POSTGRES_DB=receipt -p 5432:5432 -d postgres:16
```

#### Tabellen kontrollieren

Zum Überprüfen, ob Rechnungsdaten korrekt in der Datenbank gespeichert werden, kann die Tabelle `invoice` direkt im laufenden Container abgefragt werden:

```bash
docker exec kassenbeleg-db psql -U receipt -d receipt -c "SELECT * FROM invoice;"
```

### Backend

Startet das Quarkus-Backend im Dev-Modus (mit Hot-Reload) auf dem Standardport `8080`.

```bash
cd backend
./mvnw quarkus:dev
```

### Frontend

Startet die Angular-Webapp im Entwicklungsmodus auf dem Standardport `4200`.

```bash
cd frontend
npm install
ng serve
```

## Starten der Dummy-Kassa

Da für die Entwicklung keine echte Registrierkasse zur Verfügung steht, simuliert die Dummy-Kassa eine Kassenumgebung, die Rechnungen erzeugt und QR-Codes zur Weiterleitung an die Hauptanwendung generiert. Sie läuft komplett unabhängig vom Hauptprojekt und muss daher auf anderen Ports gestartet werden, um Portkonflikte zu vermeiden.

### Backend

Startet das Dummy-Kassa-Backend auf Port `8081` (statt dem Standardport `8080` des Hauptprojekts).

```bash
cd dummy-kasse/dummy-server
./mvnw quarkus:dev "-Dquarkus.http.port=8081"
```

### Frontend

Startet das Dummy-Kassa-Frontend auf Port `4201` (statt dem Standardport `4200` des Hauptprojekts).

```bash
cd dummy-kasse/dummy-frontend
npm install
ng serve --port 4201
```

### Dummy User (immer in der Datenbank)

- Name:
```bash
Gärtnerei Blütenzauber
```
- E-Mail:
```bash
organisation@bluetenzauber.com
```

## Deployment auf einem Server (Docker-Image)

Bei jedem Push auf `main` baut eine GitHub Action (`.github/workflows/docker-build.yml`) ein einziges Docker-Image, das Hauptanwendung, Dummy-Kassa und eine eigene PostgreSQL-Instanz bündelt, und legt es als `.tar`-Datei ab.

### 1. Image herunterladen

1. Im Repo auf GitHub den Tab **Actions** öffnen
2. Den neuesten erfolgreichen Run des Workflows **"Build Docker image"** auf `main` auswählen
3. Im Abschnitt **Artifacts** das Artifact `digitaler-kassenbeleg-docker-image` herunterladen (ein `.zip`, das die eigentliche `digitaler-kassenbeleg.tar` enthält) und entpacken

### 2. Image laden

```bash
docker load -i digitaler-kassenbeleg.tar
```

### 3. Container starten

```bash
docker run -d --name digitaler-kassenbeleg \
  -p 4200:4200 -p 4201:4201 -p 8080:8080 -p 8081:8081 \
  -e QRCODE_LINK_BASE_URL=http://<server-ip-oder-domain>:4200/ \
  digitaler-kassenbeleg:latest
```

**`QRCODE_LINK_BASE_URL`** ist die Basis-URL, die in die QR-Codes auf den Kassenbelegen eingebettet wird - sie muss die Adresse sein, unter der Kunden das Frontend tatsächlich erreichen (öffentliche IP oder Domain des Servers, inkl. abschließendem `/`). Ohne diese Variable wird der Default `http://localhost:4200/` verwendet, wodurch die QR-Codes beim Scannen mit dem Handy ins Leere laufen.

Ports:

| Port | Dienst                        |
|------|-------------------------------|
| 4200 | Hauptanwendung (Frontend)      |
| 4201 | Dummy-Kassa (Frontend)         |
| 8080 | Hauptanwendung (Backend)       |
| 8081 | Dummy-Kassa (Backend)          |

> Hinweis: Die Postgres-Daten leben nur in der beschreibbaren Schicht des Containers und sind **nicht persistent** - sie gehen beim Neuerstellen (nicht beim Neustart) des Containers verloren. Das Image ist für Demos/Tests gedacht, nicht für den Produktivbetrieb.

