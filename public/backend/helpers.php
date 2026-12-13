<?php
declare(strict_types=1);

const STATUS_CHIPS = [
    'open' => ['text' => 'Набирается', 'chip' => 'chip--soft', 'pin' => 'sm-pin--primary'],
    'soon' => ['text' => 'Нужен 1 игрок', 'chip' => 'chip--amber', 'pin' => 'sm-pin--accent'],
    'full' => ['text' => 'Набрано', 'chip' => 'chip--full', 'pin' => 'sm-pin--full'],
    'past' => ['text' => 'Прошла', 'chip' => 'chip--past', 'pin' => 'sm-pin--full'],
];

function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function url(string $path = ''): string
{
    $path = ltrim($path, '/');
    return BASE_URL . ($path === '' ? '/' : '/' . $path);
}

function asset(string $path): string
{
    return url($path);
}

function asset_url(string $path): string
{
    if (preg_match('#^(?:https?:)?//#i', $path) === 1) {
        return $path;
    }

    return asset($path);
}

function yandex_maps_url(): string
{
    return 'https://api-maps.yandex.ru/2.1/?apikey=' . rawurlencode(YANDEX_MAPS_KEY) . '&lang=ru_RU';
}

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, ?string $field = null): void
{
    json_out([
        'ok' => false,
        'error' => $message,
        'field' => $field,
    ], $status);
}

function json_input(): array
{
    $raw = file_get_contents('php://input');

    if ($raw === false || $raw === '') {
        return $_POST;
    }

    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function initials(string $name): string
{
    $words = preg_split('/\s+/u', trim($name)) ?: [];
    $words = array_values(array_filter($words, static fn (string $word): bool => $word !== ''));

    if (count($words) === 0) {
        return '?';
    }
    if (count($words) === 1) {
        return mb_strtoupper(mb_substr($words[0], 0, 1));
    }

    return mb_strtoupper(mb_substr($words[0], 0, 1) . mb_substr($words[1], 0, 1));
}

function group_date_label(DateTimeImmutable $startsAt): string
{
    $timezone = new DateTimeZone('Europe/Minsk');
    $today = new DateTimeImmutable('today', $timezone);
    $day = $startsAt->setTime(0, 0);
    $difference = (int) $today->diff($day)->format('%r%a');

    if ($difference === 0) {
        return 'Сегодня';
    }
    if ($difference === 1) {
        return 'Завтра';
    }
    if ($difference === -1) {
        return 'Вчера';
    }

    $months = [
        1 => 'января', 2 => 'февраля', 3 => 'марта', 4 => 'апреля',
        5 => 'мая', 6 => 'июня', 7 => 'июля', 8 => 'августа',
        9 => 'сентября', 10 => 'октября', 11 => 'ноября', 12 => 'декабря',
    ];

    $label = (int) $day->format('j') . ' ' . $months[(int) $day->format('n')];

    if ($day->format('Y') !== $today->format('Y')) {
        $label .= ' ' . $day->format('Y');
    }

    return $label;
}
