ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'LOCAL';
ALTER TABLE users ADD CONSTRAINT chk_users_provider CHECK (provider IN ('LOCAL', 'GOOGLE'));
ALTER TABLE users ADD COLUMN google_sub VARCHAR(255);
CREATE UNIQUE INDEX uq_users_google_sub ON users (google_sub) WHERE google_sub IS NOT NULL;

ALTER TABLE books ADD COLUMN open_library_key VARCHAR(100);
CREATE UNIQUE INDEX uq_books_open_library_key ON books (open_library_key) WHERE open_library_key IS NOT NULL;

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_books_title_trgm ON books USING gin (LOWER(title) gin_trgm_ops);
CREATE INDEX idx_authors_name_trgm ON authors USING gin (LOWER(name) gin_trgm_ops);
