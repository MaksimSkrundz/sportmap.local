<?php
declare(strict_types=1);

$pageTitle = $pageTitle ?? 'Найди партнёра - Гродно';
$styles = $styles ?? [];
$headScripts = $headScripts ?? [];
$bootstrap = $bootstrap ?? [];
$user = current_user();

$bootstrap['SPORT_USER'] = $user === null ? null : [
    'id' => $user['id'],
    'name' => $user['name'],
    'email' => $user['email'],
];

$jsonFlags = JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT;
?>
<!DOCTYPE html>
<html lang="ru" class="<?= $user === null ? '' : 'is-auth' ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= e($pageTitle) ?></title>
    <link rel="icon" type="image/svg+xml" href="<?= asset('front/favicon.svg') ?>">
    <link rel="stylesheet" href="<?= asset('front/css/style.css') ?>">
    <?php foreach ($styles as $style): ?>
        <link rel="stylesheet" href="<?= e(asset_url($style)) ?>">
    <?php endforeach; ?>
    <script>
        window.SPORT_BASE = <?= json_encode(BASE_URL, $jsonFlags) ?>;
        <?php foreach ($bootstrap as $name => $value): ?>
        window.<?= e($name) ?> = <?= json_encode($value, $jsonFlags) ?>;
        <?php endforeach; ?>
    </script>
    <?php foreach ($headScripts as $script): ?>
        <script src="<?= e(asset_url($script)) ?>"></script>
    <?php endforeach; ?>
    <script src="<?= asset('front/js/store.js') ?>"></script>
</head>
<body>
