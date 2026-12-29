-- 2-level Bookshop-style category hierarchy (100% idempotent)

-- 1. Top-level parent categories
INSERT INTO categories (name, slug, parent_id)
VALUES
    ('Fiction', 'fiction', NULL),
    ('Nonfiction', 'nonfiction', NULL),
    ('Kids & YA', 'kids-ya', NULL),
    ('Mangas & Comics', 'mangas-comics', NULL),
    ('Schooling & Stationery', 'schooling-stationery', NULL)
ON CONFLICT (slug) DO NOTHING;

-- 2. Re-parent existing V6 slugs cleanly
UPDATE categories
SET parent_id = (SELECT id FROM categories WHERE slug = 'fiction')
WHERE slug = 'literature-fiction';

UPDATE categories
SET parent_id = (SELECT id FROM categories WHERE slug = 'nonfiction')
WHERE slug = 'personal-development';

UPDATE categories
SET parent_id = (SELECT id FROM categories WHERE slug = 'kids-ya')
WHERE slug = 'youth-jeunesse';

UPDATE categories
SET parent_id = (SELECT id FROM categories WHERE slug = 'schooling-stationery')
WHERE slug IN ('schooling-pedagogy', 'stationery', 'magazines');

-- 3. Child subcategories under Fiction
INSERT INTO categories (name, slug, parent_id)
SELECT child.name, child.slug, parent.id
FROM (VALUES
    ('Science Fiction', 'science-fiction'),
    ('Fantasy', 'fantasy'),
    ('Dystopian', 'dystopian'),
    ('Classics', 'classics'),
    ('Mystery & Thriller', 'mystery-thriller'),
    ('Romance', 'romance'),
    ('Historical Fiction', 'historical-fiction')
) AS child(name, slug)
CROSS JOIN categories parent
WHERE parent.slug = 'fiction'
ON CONFLICT (slug) DO NOTHING;

-- 4. Child subcategories under Nonfiction
INSERT INTO categories (name, slug, parent_id)
SELECT child.name, child.slug, parent.id
FROM (VALUES
    ('History', 'history'),
    ('Philosophy', 'philosophy'),
    ('Psychology', 'psychology'),
    ('Science & Technology', 'science-technology'),
    ('Biography & Memoir', 'biography-memoir'),
    ('Business & Investing', 'business-investing'),
    ('Politics & Society', 'politics-society'),
    ('Arts & Photography', 'arts-photography')
) AS child(name, slug)
CROSS JOIN categories parent
WHERE parent.slug = 'nonfiction'
ON CONFLICT (slug) DO NOTHING;

-- 5. Child subcategories under Kids & YA
INSERT INTO categories (name, slug, parent_id)
SELECT child.name, child.slug, parent.id
FROM (VALUES
    ('Middle Grade', 'middle-grade'),
    ('Picture Books', 'picture-books'),
    ('Young Adult', 'young-adult')
) AS child(name, slug)
CROSS JOIN categories parent
WHERE parent.slug = 'kids-ya'
ON CONFLICT (slug) DO NOTHING;

-- 6. Child subcategories under Mangas & Comics
INSERT INTO categories (name, slug, parent_id)
SELECT child.name, child.slug, parent.id
FROM (VALUES
    ('Shonen', 'shonen'),
    ('Seinen', 'seinen'),
    ('Graphic Novels', 'graphic-novels')
) AS child(name, slug)
CROSS JOIN categories parent
WHERE parent.slug = 'mangas-comics'
ON CONFLICT (slug) DO NOTHING;
