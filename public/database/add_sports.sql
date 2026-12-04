-- Миграция: таблица видов спорта.
-- Выполните один раз в phpMyAdmin (вкладка SQL) для базы sportmap ДО открытия сайта с новым кодом.
-- Для новой установки не нужна: schema.sql уже содержит эту таблицу.

CREATE TABLE IF NOT EXISTS sports (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(30) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sports_code (code),
    UNIQUE KEY uq_sports_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO sports (code, name) VALUES
    ('volleyball', 'Волейбол'),
    ('basketball', 'Баскетбол'),
    ('football',   'Футбол'),
    ('tennis',     'Теннис'),
    ('badminton',  'Бадминтон')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Связываем метки с таблицей видов спорта (если связь уже есть, MySQL выдаст ошибку, это нормально)
ALTER TABLE sport_groups
    ADD CONSTRAINT fk_groups_sport FOREIGN KEY (sport) REFERENCES sports (code);
