# Books & Me

Modern online bookstore web application for Morocco — built with **Java 27**, **Spring Boot 4.2.1**, **Hibernate 7.4.18**, **PostgreSQL 17**, **Flyway (`V1`–`V12`)**, **React 19**, **Tailwind CSS v4**, **Nginx**, and **Docker Compose**.

## Project Layout

```text
├── backend/       # Spring Boot REST API (Java 27, Maven, Flyway, Hibernate/JPA, SSE)
├── frontend/      # React + JavaScript + Vite + Tailwind CSS storefront & admin UI
├── infra/         # docker-compose.yml (PostgreSQL + Backend + Frontend/Nginx)
├── Makefile       # One-command container workflow
└── .env.example   # Environment variable template
```

## Quick Start

1. Copy `.env.example` to `.env` and fill in `JWT_SECRET` (Base64, 256-bit+), optional `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` (for Google Sign-In), and optional dev seeding values:
   ```bash
   cp .env.example .env
   openssl rand -base64 32
   ```
   *(For Google Sign-In, add `http://localhost:5173` and `http://127.0.0.1:5173` under **Authorized JavaScript origins** in Google Cloud Console.)*
2. Start the full stack (**PostgreSQL + Backend + Frontend**):
   ```bash
   make up
   ```
3. Open:
   - Storefront: `http://localhost:5173`
   - Request a Book: `http://localhost:5173/request-book`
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
| `make test` | Run backend Maven tests (**166 tests**) |

## Key Features

### Storefront & Discovery
- **Trilingual UI + Full RTL**: Instant switcher for **English** (default), **French**, and **Arabic (RTL)**.
- **Themes & Preferences**: Dedicated `/account?tab=preferences` tab with **Light**, **Warm Paper** (`#FAF7F2`), and **Dark** reading modes plus storefront language.
- **Catalog, Fuzzy Search & Filters**: Live debounced header autocomplete, `pg_trgm` fuzzy/relevance search, live on-demand Open Library / Google Books lookup & auto-cache, collapsible **Author** & **Category** filters, language/format/price/stock facets, and smooth **Load More** pagination (`30`/batch).
- **Editorial Book Pages**: Open borderless layout with multi-angle **IRL Book Gallery** (`FRONT`, `BACK`, `SPINE`, `INTERIOR`, `IRL_PHOTO`), 5-step lazy synopsis enrichment, **More from Author**, **Sticky Add-to-Basket Bar**, and **Quick-Preview Modal**.
- **Account-Scoped Recently Viewed**: Isolated per user account (`bookme_recent_user_<id>`), paired with a scrolling **You May Also Like** marquee when fewer than 5 books are viewed.

### Accounts, Checkout & Reader Tools
- **Auth & Google Sign-In**: JWT security (`USER`/`ADMIN`), strict email validation, and **Google Identity Services** ID Token login (`POST /api/auth/google`).
- **Guest Checkout & Tracking**: No forced account — local guest cart (`bookme_guest_cart`) synced on login, public `POST /api/v1/orders/guest`, and email-verified order tracking (`GET /api/v1/orders/track/{orderNumber}?email=...`).
- **Smart Checkout**: Moroccan city shipping estimator, **free shipping at `>= 350.00 MAD`**, optional **gift wrapping (`+15.00 MAD`) & note**, COD/CMI payment methods, atomic stock decrement, and saved delivery addresses (with region & postal code).
- **Reading Lists & Favorites Export**: Custom named shelves (`/account?tab=lists`) with **Add to List** on book pages and downloadable **PDF / CSV export** (both favorites and per-list).
- **Back-in-Stock Alerts & Notifications**: Public restock alert signup (`POST /api/v1/books/{id}/stock-alerts`) with automatic notifications on restock (`0 → > 0`), plus dedicated `/account?tab=notifications` center (unread counter overlapping the Account button).
- **Book Requests**: Public `/request-book` form so readers can request missing titles/ISBNs.

### Admin Dashboard (`/admin`)
- **Unified Book Editor**: Read-only **ISBN Auto-Fill** (`GET /api/v1/admin/books/isbn-lookup`), live cover preview, **multi-photo pending queue** with side-by-side previews and in-place replace/delete, and inline editing of metadata & IRL gallery photos.
- **Analytics & Low-Stock Alerts**: Live KPI cards (**Total Orders**, clickable **Pending Orders**, **Revenue**, clickable **Low Stock**) plus searchable, paginated **Low-Stock Alerts** with inline quick restock.
- **Catalog, Orders & Book Requests**: Server-side search & pagination on Books, order status management, and a **Book Requests** tab with one-click ISBN pre-fill.
- **Real-Time Live Updates (SSE)**: Built-in Spring `SseEmitter` stream (`/api/v1/admin/events`) with unbuffered Nginx proxy — new orders, status updates, requests, and stock changes refresh automatically without reloading.

### Seeding & Media
- Optional startup seeding controlled via `SEED_ENABLED` / `SEED_BOOKS_ENABLED` in `.env` — seeds an admin account from env vars and popular books across `EN`, `FR`, `AR`, and `MA` subjects using **remote cover URLs and text metadata only** (no bulk local image downloads).
