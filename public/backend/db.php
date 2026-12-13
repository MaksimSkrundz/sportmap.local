<?php
declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    try {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
        $pdo->exec("SET time_zone = '+03:00'");
    } catch (PDOException $exception) {
        if (defined('SPORTMAP_API') && SPORTMAP_API) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'ok' => false,
                'error' => 'База данных недоступна. Проверьте настройки в backend/bootstrap.php.',
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        http_response_code(500);
        echo '<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><title>Нет базы данных</title>';
        echo '<body style="max-width:720px;margin:48px auto;padding:0 20px;font-family:Inter,Segoe UI,Arial,sans-serif">';
        echo '<h1>База данных не установлена</h1>';
        echo '<p>Создайте базу <code>sportmap</code> и импортируйте <code>database/schema.sql</code> в phpMyAdmin.</p>';
        echo '<p style="color:#64748B">' . e($exception->getMessage()) . '</p>';
        echo '</body></html>';
        exit;
    }

    return $pdo;
}
