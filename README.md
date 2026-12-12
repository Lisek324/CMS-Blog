# Blog CMS - Aplikacja wielokontenerowa Docker Compose

## 1. Opis projektu

Blog CMS to prosta aplikacja do zarządzania wpisami blogowymi.

Projekt składa się z pięciu usług:

| Usługa | Technologia | Opis |
|---|---|---|
| Frontend  | Nginx             | Serwer plików statycznych (HTML, CSS, JavaScript). |
| Backend   | Node.js + Express | REST API obsługujące logikę aplikacji. |
| Database  | PostgreSQL        | Relacyjna baza danych przechowująca artykuły. |
| Cache     | Redis             | Pamięć podręczna przyspieszająca odczyt danych. |
| Adminer   | Adminer           | Panel administracyjny umożliwiający zarządzanie bazą danych. |

### Zastosowane mechanizmy Dockera

- Dockerfile do budowania własnych obrazów frontendu i backendu.
- Docker Compose do zarządzania wieloma kontenerami.
- Własne sieci Docker zapewniające izolację komunikacji.
- Named volumes do trwałego przechowywania danych.
- Healthchecki monitorujące stan usług.
- `depends_on` z `condition: service_healthy`.
- Zmienne środowiskowe przechowywane w pliku `.env`.
- Polityka restartu `unless-stopped`.
- Redis jako cache dla endpointu pobierającego artykuły.

---

## 2. Diagram architektury

```mermaid
flowchart TB
    User[Użytkownik / Przeglądarka]

    subgraph Docker["Docker Compose"]
        subgraph Proxy["Sieć proxy"]
            Frontend["Frontend<br/>Nginx :80"]
            Adminer["Adminer :8080"]
        end

        subgraph Application["Sieć application (internal)"]
            Backend["Backend<br/>Node.js / Express :3000"]
        end

        subgraph Database["Sieć database (internal)"]
            PostgreSQL[("PostgreSQL :5432")]
            Redis[("Redis :6379")]
        end

        Frontend -->|API /api/*| Backend
        Backend -->|SQL| PostgreSQL
        Backend -->|Cache| Redis
        Adminer -->|Zarządzanie bazą| PostgreSQL
    end

    User -->|localhost:8080| Frontend
    User -->|localhost:8081| Adminer

    PostgreSQL --- Volume1[("postgres_data")]
    Redis --- Volume2[("redis_data")]
```

### Sieci Docker

| Sieć | Przeznaczenie | Usługi |
|---|---|---|
| `proxy`       | Dostęp do usług z hosta   | frontend, adminer |
| `application` | Komunikacja aplikacji     | frontend, backend |
| `database`    | Komunikacja bazodanowa    | backend, postgres, redis, adminer |

Sieci `application` i `database` są oznaczone jako `internal: true`, co ogranicza ich dostęp do zewnętrznych sieci.

### Wolumeny Docker

| Wolumen | Przeznaczenie |
|---|---|
| `postgres_data`   | Trwałe przechowywanie danych PostgreSQL |
| `redis_data`      | Trwałe przechowywanie danych Redis |

---

## 3. Wymagania

Do uruchomienia projektu wymagane są:

- Docker Desktop.
- Docker Compose V2.
- Git (opcjonalnie).
- Przeglądarka internetowa.
- Dostępne porty TCP 8080 i 8081.

### Sprawdzenie instalacji

```bash
docker --version
docker compose version
```

---

## 4. Instrukcja uruchomienia

### Krok 1. Przygotowanie projektu

Przejdź do katalogu projektu:

```bash
cd blog
```

### Krok 2. Konfiguracja zmiennych środowiskowych

Utwórz plik `.env` w głównym katalogu projektu:

```env
POSTGRES_DB=blogdb
POSTGRES_USER=bloguser
POSTGRES_PASSWORD=secure_password
```

### Krok 3. Budowanie i uruchomienie kontenerów

```bash
docker compose build
docker compose up -d
```

### Krok 4. Sprawdzenie stanu usług

```bash
docker compose ps
```

Sprawdzenie logów wszystkich usług:

```bash
docker compose logs -f
```

Sprawdzenie logów konkretnej usługi:

```bash
docker compose logs backend
docker compose logs frontend
docker compose logs postgres
docker compose logs redis
docker compose logs adminer
```

### Krok 5. Dostęp do aplikacji

| Usługa | Adres |
|---|---|
| Blog CMS | http://localhost:8080 |
| REST API | http://localhost:8080/api |
| Adminer | http://localhost:8081 |

### Krok 6. Zatrzymanie aplikacji

```bash
docker compose down
```

Usunięcie kontenerów, sieci i wolumenów:

```bash
docker compose down -v
```

> Opcja `-v` usuwa również dane zapisane w wolumenach PostgreSQL i Redis.

---

## 5. Dostępne endpointy

Backend udostępnia REST API działające na porcie 3000. Z poziomu przeglądarki API jest dostępne przez Nginx na porcie 8080.

### Lista endpointów

| Metoda | Endpoint | Opis |
|---|---|---|
| GET | `/api/health` | Sprawdzenie stanu backendu |
| GET | `/api/posts` | Pobieranie wszystkich artykułów |
| POST | `/api/posts` | Dodawanie nowego artykułu |
| DELETE | `/api/posts/:id` | Usuwanie artykułu o podanym ID |

### Przykładowe żądania

**Sprawdzenie stanu API:**

```bash
curl http://localhost:8080/api/health
```

**Pobranie artykułów:**

```bash
curl http://localhost:8080/api/posts
```

**Dodanie artykułu:**

```bash
curl -X POST http://localhost:8080/api/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"Mój artykuł","content":"Treść artykułu"}'
```

**Usunięcie artykułu:**

```bash
curl -X DELETE http://localhost:8080/api/posts/1
```

### Mechanizm Redis Cache

Endpoint `GET /api/posts` wykorzystuje Redis do buforowania danych.

Przebieg działania:

1. Backend sprawdza, czy dane znajdują się w Redis.
2. Jeśli dane istnieją (**CACHE HIT**), zwraca je bez odpytywania PostgreSQL.
3. Jeśli dane nie istnieją (**CACHE MISS**), pobiera je z PostgreSQL.
4. Wynik zostaje zapisany w Redis z czasem wygaśnięcia 60 sekund.
5. Operacje dodawania i usuwania artykułów unieważniają cache.

---

## 6. Zmienne środowiskowe

Zmienne konfiguracyjne przechowywane są w pliku `.env`.

### Zmienne PostgreSQL

| Zmienna | Opis | Przykładowa wartość |
|---|---|---|
| `POSTGRES_DB`         | Nazwa bazy danych             | `blogdb` |
| `POSTGRES_USER`       | Użytkownik PostgreSQL         | `bloguser` |
| `POSTGRES_PASSWORD`   | Hasło użytkownika PostgreSQL  | `secure_password` |

### Zmienne przekazywane do backendu

| Zmienna | Opis | Wartość |
|---|---|---|
| `PORT`            | Port serwera Express          | `3000` |
| `DATABASE_URL`    | Adres połączenia z PostgreSQL | `postgres://...@postgres:5432/...` |
| `REDIS_URL`       | Adres połączenia z Redis      | `redis://redis:6379` |

### Konfiguracja Adminera

| Zmienna | Opis | Wartość |
|---|---|---|
| `ADMINER_DEFAULT_SERVER` | Domyślny serwer bazodanowy | `postgres` |

---

## 7. Monitorowanie i diagnostyka

### Healthchecki

Każda z usług, dla których skonfigurowano healthcheck, jest monitorowana przez Docker.

| Usługa | Mechanizm kontroli |
|---|---|
| Frontend      | Sprawdzenie odpowiedzi HTTP Nginx |
| Backend       | Sprawdzenie endpointu `/api/health` |
| PostgreSQL    | `pg_isready` |
| Redis         | `redis-cli ping` |

### Przydatne polecenia

```bash
# Status kontenerów
docker compose ps

# Szczegółowe logi
docker compose logs -f

# Wykorzystanie zasobów
docker stats

# Lista sieci
docker network ls

# Lista wolumenów
docker volume ls

# Walidacja konfiguracji
docker compose config

# Ponowne budowanie obrazów
docker compose up -d --build
```

---

## 8. Struktura projektu

```text
blog
│   .dockerignore
│   .env
│   compose.yaml
│   README.md
│
├───backend
│       Dockerfile
│       package.json
│       server.js
│
├───database
│       init.sql
│
└───frontend
    │   Dockerfile
    │   nginx.conf
    │
    └───html
            app.js
            index.html
            style.css
```
---

