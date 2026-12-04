<?php
declare(strict_types=1);

define('SPORTMAP_API', true);
require __DIR__ . '/../includes/config.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    json_out(['ok' => true, 'sports' => sports_list()]);
}

// Виды спорта добавляются только напрямую в таблицу sports.
// Из сайта это действие недоступно, чтобы справочник не разрастался случайными записями.
json_error('Добавление видов спорта через сайт отключено. Обратитесь к администратору.', 405);
