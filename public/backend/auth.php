<?php
declare(strict_types=1);

function current_user(): ?array
{
    static $loaded = false;
    static $user = null;

    if ($loaded) {
        return $user;
    }
    $loaded = true;

    $userId = $_SESSION['user_id'] ?? null;
    if ($userId === null) {
        return null;
    }

    $stmt = db()->prepare('SELECT id, username, email FROM users WHERE id = ?');
    $stmt->execute([(int) $userId]);
    $row = $stmt->fetch();

    if (!$row) {
        unset($_SESSION['user_id']);
        return null;
    }

    $user = [
        'id' => (int) $row['id'],
        'name' => (string) $row['username'],
        'email' => (string) $row['email'],
    ];

    return $user;
}

function login_user(int $userId): void
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
}

function logout_user(): void
{
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => (bool) $params['secure'],
            'httponly' => (bool) $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }

    session_destroy();
}

function require_user_json(): array
{
    $user = current_user();
    if ($user === null) {
        json_error('Войдите в аккаунт.', 401);
    }
    return $user;
}
