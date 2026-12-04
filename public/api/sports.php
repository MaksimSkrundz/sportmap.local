<?php
declare(strict_types=1);

define('SPORTMAP_API', true);
require __DIR__ . '/../includes/config.php';

const MAX_SPORTS = 30;

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    json_out(['ok' => true, 'sports' => sports_list()]);
}

if ($method !== 'POST') {
    json_error('Метод не поддерживается.', 405);
}

require_user_json();
$data = json_input();

// Лишние пробелы убираем, первую букву делаем заглавной
$name = trim((string) preg_replace('/\s+/u', ' ', (string) ($data['name'] ?? '')));
$name = mb_strtoupper(mb_substr($name, 0, 1)) . mb_substr($name, 1);

if (mb_strlen($name) < 2 || mb_strlen($name) > 30) {
    json_error('Название вида спорта: от 2 до 30 символов.', 422, 'name');
}
if (!preg_match('/^[\p{L}\p{N}][\p{L}\p{N} \-]*$/u', $name)) {
    json_error('Только буквы, цифры, пробел и дефис.', 422, 'name');
}

$pdo = db();

// Такой вид спорта уже есть (регистр не важен): просто возвращаем его
$stmt = $pdo->prepare('SELECT code, name FROM sports WHERE name = ? LIMIT 1');
$stmt->execute([$name]);
$existing = $stmt->fetch();

if ($existing) {
    json_out([
        'ok' => true,
        'created' => false,
        'sport' => ['code' => (string) $existing['code'], 'name' => (string) $existing['name']],
    ]);
}

if (count(get_sports()) >= MAX_SPORTS) {
    json_error('Достигнут лимит видов спорта (' . MAX_SPORTS . ').', 422, 'name');
}

// Код нужен для меток и фильтров; для новых видов спорта берём его из названия
$code = 'sport-' . substr(md5(mb_strtolower($name)), 0, 10);

try {
    $stmt = $pdo->prepare('INSERT INTO sports (code, name) VALUES (?, ?)');
    $stmt->execute([$code, $name]);
} catch (PDOException $exception) {
    // Два человека добавили один и тот же вид спорта одновременно
    if ($exception->getCode() !== '23000') {
        throw $exception;
    }

    $stmt = $pdo->prepare('SELECT code, name FROM sports WHERE name = ? LIMIT 1');
    $stmt->execute([$name]);
    $existing = $stmt->fetch();

    if (!$existing) {
        throw $exception;
    }

    json_out([
        'ok' => true,
        'created' => false,
        'sport' => ['code' => (string) $existing['code'], 'name' => (string) $existing['name']],
    ]);
}

json_out([
    'ok' => true,
    'created' => true,
    'sport' => ['code' => $code, 'name' => $name],
], 201);
