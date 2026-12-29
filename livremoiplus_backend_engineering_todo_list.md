# LivreMoiPlus — Detailed Java Spring Boot & PostgreSQL Backend Todo List

This checklist is structured in **chronological build phases**. Complete each phase sequentially so that whenever you are ready to connect a React component, its corresponding API endpoints are already tested and working.

## Phase 1: Project Setup & Local Environment

* Initialize a Spring Boot 3.x project using **Spring Initializr** (Java 27, Maven).

* Add core dependencies in `pom.xml`:

  * `Spring Web` (REST APIs)

  * `Spring Data JPA` (Database access)

  * `PostgreSQL Driver`

  * `Validation` (`jakarta.validation` for request DTOs)

  * `Spring Security` + `jjwt` (Authentication & JWT)

  * `Lombok` (Reduce boilerplate getters/setters/builders)

  * `Flyway Migration` (Version control for SQL schemas)

  * `Springdoc OpenAPI` (Swagger UI for testing your APIs interactively)

* Install and run **PostgreSQL** locally (or via Docker Compose).

* Create a database named `livremoiplus_db`.

* Configure `application.yml` (or `application.properties`) with database credentials, JPA settings (`ddl-auto: validate` when using Flyway), and server port (`8080`).

* Set up a clean package architecture:

  * `config/`, `controller/`, `dto/`, `entity/`, `exception/`, `repository/`, `service/`, `client/` (for external library APIs).

## Phase 2: Database Schema & Flyway Migrations

Create SQL migration scripts in `src/main/resources/db/migration/`:

* `V1__init_users_and_roles.sql`:

  * `users` table (`id`, `full_name`, `email`, `password_hash`, `phone`, `city`, `role`, `created_at`).

* `V2__init_books_catalog.sql`:

  * `categories` table (`id`, `name`, `slug`, `parent_id`).

  * `authors` table (`id`, `name`, `bio`).

  * `books` table (`id`, `isbn10`, `isbn13`, `title`, `synopsis`, `language`, `format`, `page_count`, `publisher`, `publication_year`, `price_mad`, `stock_quantity`, `dimensions`, `weight_grams`, `cover_image_url`, `created_at`, `updated_at`).

  * Join tables: `book_categories` (`book_id`, `category_id`) and `book_authors` (`book_id`, `author_id`).

* `V3__init_book_gallery_and_reviews.sql`:

  * `book_images` table (`id`, `book_id`, `image_url`, `image_type` ENUM: `FRONT`, `BACK`, `SPINE`, `INTERIOR`, `IRL_PHOTO`, `display_order`).

  * `reviews` table (`id`, `book_id`, `user_id`, `rating`, `comment`, `verified_purchase`, `created_at`).

* `V4__init_orders_and_wishlist.sql`:

  * `carts` & `cart_items` tables.

  * `orders` table (`id`, `user_id`, `order_number`, `status`, `payment_method`, `shipping_city`, `shipping_address`, `shipping_cost_mad`, `total_mad`, `created_at`).

  * `order_items` table (`id`, `order_id`, `book_id`, `quantity`, `unit_price_mad`).

  * `wishlists` table (`user_id`, `book_id`, `created_at`).

* Add PostgreSQL indexes on `books(isbn13)`, `books(isbn10)`, `books(title)`, and `books(language)` for fast search.

## Phase 3: External Library API Integration (ISBN Enrichment)

Automate book data entry by fetching metadata using ISBN numbers.

* Choose your primary free API:

  * **Open Library API:** `https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data`

  * **Google Books API:** `https://www.googleapis.com/books/v1/volumes?q=isbn:{isbn}`

* Create a `WebClient` or `RestClient` bean in `config/RestClientConfig.java`.

* Build `client/ExternalLibraryClient.java` with a method `fetchBookByIsbn(String isbn)`.

* Create DTOs to map the external JSON response (title, authors, publishers, page count, cover image URLs, publish date).

* Build an Admin endpoint `POST /api/v1/admin/books/import-isbn/{isbn}` that:

  1. Checks if the ISBN already exists in PostgreSQL.

  2. Calls the external API if not found.

  3. Maps and saves the Book, Authors, and default cover image to your DB.

  4. Allows the admin to manually set `price_mad` and `stock_quantity`.

## Phase 4: Book Catalog, IRL Gallery & Advanced Filtering

* Build `Book`, `Author`, `Category`, and `BookImage` JPA entities and repositories.

* Implement **Dynamic Filtering** using **Spring Data JPA `Specification<Book>`**:

  * Keyword search (title, author, ISBN-10, ISBN-13).

  * Filter by `language` (FR, AR, EN, etc.).

  * Filter by `categoryId` / `slug`.

  * Filter by `minPrice` and `maxPrice` (MAD).

  * Filter by `format` (PAPERBACK, HARDCOVER).

  * Filter by `inStockOnly` (boolean).

  * Sorting (`price_asc`, `price_desc`, `newest`, `rating_desc`).

  * Pagination (`page`, `size`).

* Build Book REST Endpoints (`BookController`):

  * `GET /api/v1/books` (with all query params above).

  * `GET /api/v1/books/{id}` (full details + IRL gallery images + average rating).

  * `GET /api/v1/books/isbn/{isbn}` (lookup by ISBN).

  * `POST /api/v1/admin/books` (create book manually).

  * `PUT /api/v1/admin/books/{id}` (update book).

  * `DELETE /api/v1/admin/books/{id}` (soft delete or remove).

* Build **IRL Gallery Upload** (`BookImageController`):

  * `POST /api/v1/admin/books/{bookId}/images` (Multipart file upload storing image locally or to Cloudinary/S3 + saving URL & `image_type` in DB).

  * `DELETE /api/v1/admin/books/images/{imageId}`.

## Phase 5: Authentication & Security (JWT)

* Configure `SecurityFilterChain` in `config/SecurityConfig.java`:

  * Permit public access to `GET /api/v1/books/**`, `GET /api/v1/categories/**`, `/api/v1/auth/**`, and Swagger UI (`/swagger-ui/**`).

  * Protect `/api/v1/admin/**` with `hasRole("ADMIN")`.

  * Protect `/api/v1/cart/**`, `/api/v1/orders/**`, `/api/v1/wishlist/**` with `authenticated()`.

* Implement **CORS configuration** to allow requests from your React frontend (`http://localhost:5173`).

* Implement `JwtService` (generate token, extract email, validate expiration).

* Implement `JwtAuthenticationFilter`.

* Build `AuthController`:

  * `POST /api/v1/auth/register` (hash password with `BCryptPasswordEncoder`).

  * `POST /api/v1/auth/login` (return JWT + user profile DTO).

  * `GET /api/v1/auth/me` (get current logged-in user).

## Phase 6: Cart, Shipping Instructions & Orders

* Build **City Shipping Calculator Service**:

  * Store or map Moroccan cities to shipping fees & estimated delivery days (e.g., Agadir, Casablanca, Rabat, Marrakech, Tangier, Other).

  * Expose `GET /api/v1/shipping/cities` so the React frontend can display clear delivery instructions.

* Build **Cart API** (`CartController`):

  * `GET /api/v1/cart`

  * `POST /api/v1/cart/items` (add book + quantity; validate stock).

  * `PUT /api/v1/cart/items/{itemId}` (update quantity).

  * `DELETE /api/v1/cart/items/{itemId}`.

* Build **Order API** (`OrderController`):

  * `POST /api/v1/orders` (convert cart to order inside a `@Transactional` method, decrement book stock, calculate shipping + total, clear cart).

  * `GET /api/v1/orders/my-orders` (customer order history).

  * `GET /api/v1/orders/{orderNumber}` (order tracking status).

  * `PATCH /api/v1/admin/orders/{id}/status` (Admin updates status: `CONFIRMED`, `PACKING`, `SHIPPED`, `DELIVERED`).

## Phase 7: Reviews & Wishlist

* Build **Review API** (`ReviewController`):

  * `GET /api/v1/books/{bookId}/reviews` (paginated).

  * `POST /api/v1/books/{bookId}/reviews` (check if user previously ordered the book to set `verified_purchase = true`).

* Build **Wishlist API** (`WishlistController`):

  * `GET /api/v1/wishlist`

  * `POST /api/v1/wishlist/{bookId}`

  * `DELETE /api/v1/wishlist/{bookId}`

## Phase 8: Error Handling, Testing & Documentation

* Create a `@RestControllerAdvice` (`GlobalExceptionHandler.java`) to return clean, consistent JSON error responses for:

  * `404 Not Found` (book/order not found)

  * `400 Bad Request` (validation errors, out-of-stock errors)

  * `401 Unauthorized` / `403 Forbidden`

* Verify every endpoint using **Swagger UI** (`http://localhost:8080/swagger-ui.html`) or Postman.

* Write basic unit/integration tests for `BookService`, `ExternalLibraryClient`, and `OrderService` stock deduction.

* Create a `docker-compose.yml` for PostgreSQL so your database setup is reproducible.