<?php
declare(strict_types=1);

require __DIR__ . '/backend/bootstrap.php';

$user = current_user();
$groups = fetch_groups($user['id'] ?? null, 'map');

$pageTitle = 'Карта - Найди партнёра';
$active = 'map';
$pageClass = 'page--map';
$styles = ['front/css/map.css'];
$headScripts = [yandex_maps_url()];
$bootstrap = ['SPORT_GROUPS' => $groups, 'SPORT_LIST' => sports_list()];

require __DIR__ . '/backend/views/head.php';
require __DIR__ . '/backend/views/header.php';
?>
<main class="main map-page">
    <aside class="sidebar">
        <h1 class="sidebar__title">Метки в Гродно</h1>

        <input class="field__control" type="search" name="q"
            placeholder="Поиск по активности" aria-label="Поиск по активности">

        <div class="filters">
            <div class="filters__group">
                <label class="filters__title" for="sportFilter">Активность</label>
                <select class="field__control sidebar__select" id="sportFilter" name="sport">
                    <option value="all">Все виды спорта</option>
                    <?php foreach (get_sports() as $sportCode => $sportName): ?>
                        <option value="<?= e($sportCode) ?>"><?= e($sportName) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="filters__group">
                <span class="filters__title" id="f-period">Период</span>
                <div class="period" role="group" aria-labelledby="f-period">
                    <label class="period__field">
                        <span class="period__label">С</span>
                        <input class="field__control" type="date" name="date_from" id="dateFrom"
                            aria-label="Показать метки с даты">
                    </label>
                    <label class="period__field">
                        <span class="period__label">По</span>
                        <input class="field__control" type="date" name="date_to" id="dateTo"
                            aria-label="Показать метки по дату">
                    </label>
                </div>
                <button class="filters__reset" type="button" id="dateReset">Показать все метки</button>
            </div>
        </div>

        <p class="sidebar__count"></p>

        <ul class="results"></ul>

        <div class="results__empty" id="resultsEmpty" hidden>
            <p class="results__empty-title">Групп не найдено</p>
            <p class="results__empty-text">На карте показываются только предстоящие встречи. Измените фильтры или поставьте новую метку.</p>
        </div>
    </aside>

    <section class="map-area" aria-label="Карта">
        <div class="map-area__canvas" id="map" role="application" aria-label="Карта Гродно с метками"></div>

        <p class="map-area__hint">Кликните на карту, чтобы поставить метку</p>

        <ul class="legend" aria-label="Обозначения на карте">
            <li class="legend__item"><span class="legend__dot legend__dot--primary"></span>Набирается</li>
            <li class="legend__item"><span class="legend__dot legend__dot--accent"></span>Нужен 1 игрок</li>
            <li class="legend__item"><span class="legend__dot legend__dot--full"></span>Набрано</li>
        </ul>
    </section>
</main>

<dialog class="mark-dialog" id="markDialog" aria-labelledby="markDialogTitle" tabindex="-1" autofocus>
    <form class="mark-form" id="markForm" action="#" method="post" novalidate>
        <div class="mark-form__head">
            <h2 class="mark-form__title" id="markDialogTitle">Новая метка</h2>
            <button class="auth-dialog__close" type="button" aria-label="Закрыть" data-close>&times;</button>
        </div>
        <p class="mark-form__coords" id="markCoords"></p>

        <div class="field">
            <label class="field__label" for="markSport">Активность</label>
            <select class="field__control" id="markSport" name="markSport" required>
                <?php foreach (get_sports() as $sportCode => $sportName): ?>
                    <option value="<?= e($sportCode) ?>"><?= e($sportName) ?></option>
                <?php endforeach; ?>
            </select>
        </div>

        <div class="mark-form__row">
            <div class="field">
                <label class="field__label" for="markDate">Дата встречи</label>
                <input class="field__control" id="markDate" name="date" type="date" required>
            </div>
            <div class="field">
                <label class="field__label" for="markTime">Время встречи</label>
                <input class="field__control" id="markTime" name="time" type="time" required>
            </div>
            <div class="field field--total">
                <label class="field__label" for="markTotal">Сколько человек нужно</label>
                <input class="field__control" id="markTotal" name="total" type="number"
                    min="2" max="30" step="1" value="4" inputmode="numeric" required>
            </div>
        </div>

        <div class="field">
            <label class="field__label" for="markDesc">Описание</label>
            <textarea class="field__control" id="markDesc" name="desc" rows="3" maxlength="200"
                placeholder="Уровень игры, что взять с собой"></textarea>
            <span class="field__hint" id="markDescCount">0 / 200</span>
        </div>

        <p class="mark-form__error" id="markError" role="alert" hidden></p>

        <div class="mark-form__actions">
            <button class="btn btn--outline" type="button" data-close>Отмена</button>
            <button class="btn btn--primary" type="submit">Поставить метку</button>
        </div>
    </form>
</dialog>

<?php
$scripts = ['front/js/data.js', 'front/js/map.js'];
$showFooter = false;
require __DIR__ . '/backend/views/footer.php';
