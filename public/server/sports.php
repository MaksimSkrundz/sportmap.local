<?php
declare(strict_types=1);

define('SPORTMAP_API', true);
require __DIR__ . '/../backend/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    json_out(['ok' => true, 'sports' => sports_list()]);
}

json_error('Добавление видов спорта через сайт отключено. Обратитесь к администратору.', 405);
