// Общие данные и мелкие функции для карты и профиля.
(function () {
    'use strict';

    // Виды спорта приходят из базы (таблица sports), см. map.php: window.SPORT_LIST
    var SPORTS = {};
    (window.SPORT_LIST || []).forEach(function (sport) {
        SPORTS[sport.code] = sport.name;
    });

    var STATUS = {
        open: { text: 'Набирается', chip: 'chip--soft', pin: 'sm-pin--primary' },
        soon: { text: 'Нужен 1 игрок', chip: 'chip--amber', pin: 'sm-pin--accent' },
        full: { text: 'Набрано', chip: 'chip--full', pin: 'sm-pin--full' },
        past: { text: 'Прошла', chip: 'chip--past', pin: 'sm-pin--full' }
    };

    // Всё, что вводит пользователь, перед вставкой в HTML экранируем
    function esc(value) {
        return String(value).replace(/[&<>"']/g, function (character) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
        });
    }

    function pad(number) {
        return number < 10 ? '0' + number : String(number);
    }

    window.SportData = {
        SPORTS: SPORTS,
        STATUS: STATUS,
        esc: esc,
        pad: pad
    };
})();
