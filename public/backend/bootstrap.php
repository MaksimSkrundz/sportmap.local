<?php
declare(strict_types=1);

const DB_HOST = '127.0.1.30';
const DB_NAME = 'sportmap';
const DB_USER = 'root';
const DB_PASS = '';

const YANDEX_MAPS_KEY = '1e3ed427-2f0c-4e97-90f7-6714844643f2';

date_default_timezone_set('Europe/Minsk');

$projectRoot = str_replace('\\', '/', (string) realpath(__DIR__ . '/..'));
$documentRoot = str_replace('\\', '/', (string) realpath($_SERVER['DOCUMENT_ROOT'] ?? ''));
$basePath = '';

if ($documentRoot !== '' && strncasecmp($projectRoot, $documentRoot, strlen($documentRoot)) === 0) {
    $basePath = substr($projectRoot, strlen($documentRoot));
}

define('BASE_URL', rtrim($basePath, '/'));

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => BASE_URL === '' ? '/' : BASE_URL . '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/groups.php';
require_once __DIR__ . '/chats.php';

if (defined('SPORTMAP_API') && SPORTMAP_API) {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');

    set_exception_handler(static function (Throwable $exception): void {
        error_log(
            'SportMap API: ' . $exception->getMessage() .
            ' in ' . $exception->getFile() . ':' . $exception->getLine()
        );

        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
        }

        echo json_encode([
            'ok' => false,
            'error' => 'Внутренняя ошибка сервера. Попробуйте ещё раз.',
        ], JSON_UNESCAPED_UNICODE);
    });
}
