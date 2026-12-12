CREATE TABLE IF NOT EXISTS posts (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO posts (title, content)
VALUES
(
    'Witaj w Blog CMS!',
    'To jest pierwszy artykuˆ w naszej aplikacji.'
),
(
    'Docker Compose w praktyce',
    'Nasza aplikacja dziaˆa w architekturze wielokontenerowej.'
);
