-- Миграция: убираем поле «Место» у меток.
-- Выполните один раз в phpMyAdmin (вкладка SQL) для базы sportmap ДО открытия сайта с новым кодом.
-- Для новой установки не нужна: schema.sql уже без этого столбца.

ALTER TABLE sport_groups DROP COLUMN place;
