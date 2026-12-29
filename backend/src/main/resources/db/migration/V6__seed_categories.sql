INSERT INTO categories (name, slug)
VALUES
    ('Literature & Fiction', 'literature-fiction'),
    ('Personal Development', 'personal-development'),
    ('Mangas & Comics', 'mangas-comics'),
    ('Youth & Jeunesse', 'youth-jeunesse'),
    ('Schooling & Pedagogy', 'schooling-pedagogy'),
    ('Stationery', 'stationery'),
    ('Magazines', 'magazines')
ON CONFLICT (slug) DO NOTHING;
