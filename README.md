# LivreMoiPlus

Modern online bookstore web application for Morocco — built with **Java 27**, **Spring Boot 4.2.1**, **PostgreSQL 17**, **Flyway**, **React 19**, **Tailwind CSS v4**, and **Docker Compose**.

## Project Layout

```text
├── backend/       # Spring Boot REST API (Java 27, Maven, Flyway, Hibernate/JPA)
├── frontend/      # React + JavaScript + Vite + Tailwind CSS storefront & admin UI
├── infra/         # docker-compose.yml (PostgreSQL + Backend + Frontend/Nginx)
├── Makefile       # One-command container workflow
└── .env.example   # Environment variable template
```

## Quick Start

1. Copy `.env.example` to `.env` and fill in `JWT_SECRET` (Base64, 256-bit+) and optional dev seeding values:
   ```bash
   cp .env.example .env
   openssl rand -base64 32
   ```
2. Start the full stack (**PostgreSQL + Backend + Frontend**):
   ```bash
   make up
   ```
3. Open:
   - Storefront: `http://localhost:5173`
   - Swagger UI: `http://localhost:8080/swagger-ui.html`
   - Admin Dashboard: `http://localhost:5173/admin` *(requires an `ADMIN` account)*

## Common Commands

| Command | Action |
| :--- | :--- |
| `make up` | Build and start all containers detached |
| `make down` | Stop containers |
| `make reset` | Stop containers and wipe volumes (fresh DB) |
| `make rebuild` | Rebuild and force-recreate containers |
| `make logs` | Tail container logs |
| `make status` | Check container status |
| `make db-shell` | Open `psql` inside PostgreSQL |
| `make test` | Run backend Maven tests |

## Key Features

- **Real ISBN Enrichment**: Admin imports books via **Open Library API** with **Google Books API** fallback (`POST /api/v1/admin/books/import-isbn/{isbn}`).
- **Catalog & Multi-Facet Filtering**: Dynamic Spring Data JPA `Specification<Book>` search (`q`, `languages`, `formats`, `categoryId`/`categorySlug`, price range, `inStockOnly`, sorting, pagination) with soft delete (`V5`).
- **IRL Book Gallery**: Multi-angle photo uploads (`FRONT`, `BACK`, `SPINE`, `INTERIOR`, `IRL_PHOTO`) with graceful 1-photo fallback.
- **Trilingual UI + RTL**: Amazon-style language switcher (`EN` default, `FR`, `AR` with full RTL layout).
- **Auth, Cart, Shipping, Orders & Wishlist**: JWT security (`USER`/`ADMIN`), Moroccan city shipping estimator (`GET /api/v1/shipping/cities`), COD/CMI checkout with atomic stock decrement, order tracking timeline, wishlist, and saved addresses.
- **Optional Startup Seeding**: Controlled via `SEED_ENABLED` / `SEED_BOOKS_ENABLED` in `.env` — seeds an admin account from env vars and starter books through the real external ISBN API when the catalog is empty.
