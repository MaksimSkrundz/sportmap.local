(function () {
    'use strict';

    var D = window.SportData;
    var Store = window.SportStore;
    var SPORTS = D.SPORTS;
    var STATUS = D.STATUS;
    var esc = D.esc;

    var mapBox = document.getElementById('map');
    var resultsEl = document.querySelector('.results');
    var countEl = document.querySelector('.sidebar__count');
    var emptyEl = document.getElementById('resultsEmpty');
    var searchEl = document.querySelector('input[name="q"]');

    var GRODNO = [53.6778, 23.8295]; // широта, долгота — так координаты ждёт API 2.1

    var PIN_COLORS = {
        'sm-pin--primary': '#0F766E',
        'sm-pin--accent': '#F59E0B',
        'sm-pin--full': '#64748B'
    };

    var GROUPS = (window.SPORT_GROUPS || []).map(function (group) {
        return Object.assign({}, group);
    });

    var items = {};
    var activeId = null;
    var map = null;

    function coords(group) {
        return [group.lat, group.lng];
    }

    function findGroup(id) {
        for (var i = 0; i < GROUPS.length; i++) {
            if (GROUPS[i].id === id) return GROUPS[i];
        }
        return null;
    }

    // Размер картинки значка. Сам кружок 34 px, остальное — запас под тень:
    // если картинка вплотную к кружку, тень обрезается по её границам и получается «квадрат».
    var PIN_BOX = 56;

    // Круглая метка с белой обводкой и тенью — как в дизайне проекта
    function pinIcon(pin) {
        var color = PIN_COLORS[pin] || PIN_COLORS['sm-pin--primary'];
        var c = PIN_BOX / 2;
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PIN_BOX + '" height="' + PIN_BOX + '" viewBox="0 0 ' + PIN_BOX + ' ' + PIN_BOX + '">' +
            // область фильтра тоже с запасом, иначе тень обрежется ею
            '<defs><filter id="s" x="-80%" y="-80%" width="260%" height="260%">' +
            '<feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0F172A" flood-opacity="0.3"/>' +
            '</filter></defs>' +
            '<circle cx="' + c + '" cy="' + c + '" r="14.5" fill="' + color + '" stroke="#fff" stroke-width="5" filter="url(#s)"/>' +
            '</svg>';

        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    }

    /* ===== Разметка карточек ===== */

    function popupHtml(group) {
        var status = STATUS[group.status] || STATUS.open;
        var button;

        if (group.mine || group.joined) {
            button = '<span class="btn gp__btn gp__btn--full">Вы в группе</span>';
        } else if (group.status === 'full') {
            button = '<span class="btn gp__btn gp__btn--full">Группа набрана</span>';
        } else {
            button = '<button class="btn btn--primary gp__btn" type="button" data-join="' + group.id + '">Присоединиться</button>';
        }

        return '<div class="gp">' +
            '<span class="chip ' + status.chip + '">' + status.text + '</span>' +
            '<h3 class="gp__title">' + esc(group.name) + ' · ' + esc(group.time) + '</h3>' +
            '<p class="gp__text">' + group.have + ' из ' + group.total + ' · чат с ' + esc(group.chat) + '</p>' +
            (group.desc ? '<p class="gp__text gp__desc">' + esc(group.desc) + '</p>' : '') +
            button +
            '</div>';
    }

    function listInnerHtml(group) {
        var status = STATUS[group.status] || STATUS.open;
        return '<span class="result__row">' +
            '<span class="chip ' + status.chip + '">' + status.text + '</span>' +
            '<span class="result__time">' + esc(group.time) + '</span>' +
            '</span>' +
            '<span class="result__name">' + esc(group.name) + '</span>' +
            '<span class="result__text">' + group.have + ' из ' + group.total + ' · чат с ' + esc(group.chat) + '</span>';
    }

    function createListItem(group) {
        var li = document.createElement('li');
        li.className = 'results__item';
        li.dataset.sport = group.sport;
        li.innerHTML = '<a data-group="' + group.id + '" class="result" href="#">' + listInnerHtml(group) + '</a>';
        return li;
    }

    // Список слева: сначала мои метки (новые сверху), потом остальные
    function renderResults() {
        var mine = GROUPS.filter(function (group) { return group.mine; }).reverse();
        var others = GROUPS.filter(function (group) { return !group.mine; });

        resultsEl.innerHTML = '';
        mine.concat(others).forEach(function (group) {
            resultsEl.appendChild(createListItem(group));
        });
    }

    function plural(number) {
        var last = number % 10;
        var lastTwo = number % 100;
        if (last === 1 && lastTwo !== 11) return 'группа';
        if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'группы';
        return 'групп';
    }

    function currentSport() {
        var checked = document.querySelector('input[name="sport"]:checked');
        return checked ? checked.value : 'all';
    }

    function currentPeriod() {
        var checked = document.querySelector('input[name="time"]:checked');
        return checked ? checked.value : 'all';
    }

    // Дата по Минску в виде YYYY-MM-DD: фильтры не зависят от часового пояса браузера
    function minskDate(value) {
        var date = new Date(value);

        try {
            var parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Minsk',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).formatToParts(date);

            var result = {};
            parts.forEach(function (part) {
                if (part.type !== 'literal') result[part.type] = part.value;
            });

            if (result.year && result.month && result.day) {
                return result.year + '-' + result.month + '-' + result.day;
            }
        } catch (error) {
            // ниже обычная локальная дата
        }

        return date.getFullYear() + '-' + D.pad(date.getMonth() + 1) + '-' + D.pad(date.getDate());
    }

    function matchesFilters(group) {
        var sport = currentSport();
        if (sport !== 'all' && group.sport !== sport) return false;

        var period = currentPeriod();
        if (period !== 'all') {
            var startsAt = new Date(group.startsAt);
            var now = new Date();

            if (period === 'now') {
                var difference = startsAt.getTime() - now.getTime();
                if (difference < 0 || difference > 2 * 60 * 60 * 1000) return false;
            } else if (period === 'today') {
                if (minskDate(startsAt) !== minskDate(now)) return false;
            } else if (period === 'tomorrow') {
                if (minskDate(startsAt) !== minskDate(Date.now() + 24 * 60 * 60 * 1000)) return false;
            }
        }

        if (searchEl) {
            var query = searchEl.value.trim().toLowerCase();
            if (query && group.name.toLowerCase().indexOf(query) === -1) {
                return false;
            }
        }

        return true;
    }

    // Прячет лишние карточки списка, обновляет счётчик и пустое состояние
    function updateList() {
        var shown = 0;

        resultsEl.querySelectorAll('.results__item').forEach(function (li) {
            var link = li.querySelector('.result');
            var group = link ? findGroup(Number(link.dataset.group)) : null;
            var visible = !!group && matchesFilters(group);
            li.hidden = !visible;
            if (visible) shown++;
        });

        countEl.textContent = shown ? 'Найдено ' + shown + ' ' + plural(shown) : '';
        countEl.hidden = !shown;
        emptyEl.hidden = shown > 0;
    }

    // Список и счётчик готовы сразу, не дожидаясь карты
    renderResults();
    updateList();

    function showError(text) {
        mapBox.innerHTML = '<p class="map__error">' + esc(text) + '</p>';
    }

    if (typeof ymaps === 'undefined') {
        showError('Не удалось загрузить Яндекс Карты. Проверьте ключ YANDEX_MAPS_KEY в includes/config.php ' +
            'и ограничение по домену в кабинете разработчика Яндекса.');
        return;
    }

    ymaps.ready(initMap);

    function initMap() {
        try {
            map = new ymaps.Map(mapBox, {
                center: GRODNO,
                zoom: 13,
                controls: ['zoomControl']
            }, {
                suppressMapOpenBlock: true
            });

            // Кнопки масштаба — справа, как в прежнем оформлении карты
            map.controls.get('zoomControl').options.set('position', { right: 16, top: 120 });

            // Собственный макет балуна. Штатный у Яндекса состоит из нескольких слоёв с разными тенями и размерами,
            // из-за чего появлялась «вторая карточка» и балун съезжал от метки. Здесь слой один, а положение
            // считается по реальному размеру карточки (как в официальном примере «собственный макет балуна»).
            function createBalloonLayouts() {
                var Layout = ymaps.templateLayoutFactory.createClass(
                    '<div class="sm-balloon">' +
                        '<button class="sm-balloon__close" type="button" aria-label="Закрыть">&times;</button>' +
                        '<div class="sm-balloon__body">' +
                            '$[[options.contentLayout observeSize minWidth=250 maxWidth=290 maxHeight=460]]' +
                        '</div>' +
                        '<div class="sm-balloon__arrow"></div>' +
                    '</div>', {
                        build: function () {
                            Layout.superclass.build.call(this);
                            this._el = this.getParentElement().querySelector('.sm-balloon');
                            this._closeBtn = this._el.querySelector('.sm-balloon__close');
                            this._onClose = this.onCloseClick.bind(this);
                            this._closeBtn.addEventListener('click', this._onClose);
                            this.applyOffset();
                        },

                        clear: function () {
                            if (this._closeBtn) this._closeBtn.removeEventListener('click', this._onClose);
                            this._el = null;
                            Layout.superclass.clear.call(this);
                        },

                        onSublayoutSizeChange: function () {
                            Layout.superclass.onSublayoutSizeChange.apply(this, arguments);
                            if (!this._el) return;
                            this.applyOffset();
                            this.events.fire('shapechange');
                        },

                        // Хвостик остриём ровно в точке привязки: карточка по центру над ней
                        applyOffset: function () {
                            var arrow = this._el.querySelector('.sm-balloon__arrow');
                            this._el.style.left = -(this._el.offsetWidth / 2) + 'px';
                            this._el.style.top = -(this._el.offsetHeight + arrow.offsetHeight) + 'px';
                        },

                        onCloseClick: function (event) {
                            event.preventDefault();
                            this.events.fire('userclose');
                        },

                        // Область, по которой Яндекс понимает, что клик пришёлся на балун, а не на карту
                        getShape: function () {
                            if (!this._el) return Layout.superclass.getShape.call(this);
                            var arrow = this._el.querySelector('.sm-balloon__arrow');
                            var left = parseFloat(this._el.style.left) || 0;
                            var top = parseFloat(this._el.style.top) || 0;
                            return new ymaps.shape.Rectangle(new ymaps.geometry.pixel.Rectangle([
                                [left, top],
                                [left + this._el.offsetWidth, top + this._el.offsetHeight + arrow.offsetHeight]
                            ]));
                        }
                    });

                var Content = ymaps.templateLayoutFactory.createClass('$[properties.balloonContentBody]');

                return { balloon: Layout, content: Content };
            }

            var balloonLayouts = null;
            try {
                balloonLayouts = createBalloonLayouts();
            } catch (error) {
                // Если макет не собрался, остаётся штатный балун: карточка всё равно откроется
                console.warn('Собственный балун не создан, используется штатный:', error);
            }

            var clickTimer = null;

            function setActive(id) {
                resultsEl.querySelectorAll('.result').forEach(function (link) {
                    link.classList.toggle('result--active', Number(link.dataset.group) === id);
                });
            }

            function closeBalloon() {
                if (activeId === null) return;

                var item = items[activeId];
                if (item) item.placemark.balloon.close();

                activeId = null;
                setActive(null);
            }

            function openBalloon(id) {
                var item = items[id];
                if (!item || !item.onMap) return;

                if (activeId !== null && activeId !== id) {
                    var previous = items[activeId];
                    if (previous) previous.placemark.balloon.close();
                }

                item.placemark.balloon.open();
                activeId = id;
                setActive(id);
            }

            // Создаёт на карте метку для группы
            function addGroup(group) {
                var status = STATUS[group.status] || STATUS.open;

                var options = {
                    iconLayout: 'default#image',
                    iconImageHref: pinIcon(status.pin),
                    iconImageSize: [PIN_BOX, PIN_BOX],
                    iconImageOffset: [-PIN_BOX / 2, -PIN_BOX / 2],
                    openBalloonOnClick: false,
                    hideIconOnBalloonOpen: false,
                    balloonPanelMaxMapArea: 0
                };

                if (balloonLayouts) {
                    options.balloonLayout = balloonLayouts.balloon;
                    options.balloonContentLayout = balloonLayouts.content;
                    // Остриё хвостика на 5 px выше края значка (значок 34 px, центр в точке)
                    options.balloonOffset = [0, -22];
                } else {
                    options.balloonOffset = [0, -30];
                    options.balloonCloseButton = true;
                    options.balloonMaxWidth = 320;
                }

                var placemark = new ymaps.Placemark(coords(group), {
                    balloonContentBody: popupHtml(group),
                    hintContent: group.name + ', ' + group.time
                }, options);

                placemark.events.add('click', function () {
                    if (activeId === group.id && placemark.balloon.isOpen()) {
                        closeBalloon();
                    } else {
                        openBalloon(group.id);
                    }
                });

                placemark.events.add('balloonopen', function () {
                    activeId = group.id;
                    setActive(group.id);
                });

                placemark.events.add('balloonclose', function () {
                    if (activeId === group.id) {
                        activeId = null;
                        setActive(null);
                    }
                });

                map.geoObjects.add(placemark);

                items[group.id] = {
                    group: group,
                    placemark: placemark,
                    onMap: true
                };
            }

            GROUPS.forEach(addGroup);

            // После изменения группы (вступили) обновляем метку, карточку и строку списка
            function applyGroup(group) {
                var index = GROUPS.findIndex(function (item) { return item.id === group.id; });
                if (index === -1) GROUPS.push(group);
                else GROUPS[index] = group;

                var item = items[group.id];
                if (item) {
                    var status = STATUS[group.status] || STATUS.open;
                    item.group = group;
                    item.placemark.properties.set({
                        balloonContentBody: popupHtml(group),
                        hintContent: group.name + ', ' + group.time
                    });
                    item.placemark.options.set('iconImageHref', pinIcon(status.pin));
                }

                var link = resultsEl.querySelector('.result[data-group="' + group.id + '"]');
                if (link) link.innerHTML = listInnerHtml(group);
            }

            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') closeBalloon();
            });

            function fitVisible(animate) {
                var visible = GROUPS.filter(function (group) {
                    return items[group.id] && items[group.id].onMap;
                });

                if (!visible.length) return;

                var duration = animate ? 400 : 0;

                if (visible.length === 1) {
                    map.setCenter(coords(visible[0]), 15, { duration: duration });
                    return;
                }

                var lats = visible.map(function (group) { return group.lat; });
                var lngs = visible.map(function (group) { return group.lng; });
                var minLng = Math.min.apply(null, lngs);
                var maxLng = Math.max.apply(null, lngs);
                var minLat = Math.min.apply(null, lats);
                var maxLat = Math.max.apply(null, lats);
                var padLng = Math.max((maxLng - minLng) * 0.3, 0.004);
                var padLat = Math.max((maxLat - minLat) * 0.3, 0.003);

                map.setBounds([
                    [minLat - padLat, minLng - padLng],
                    [maxLat + padLat, maxLng + padLng]
                ], {
                    checkZoomRange: true,
                    zoomMargin: 40,
                    duration: duration
                });
            }

            // Летим к группе и открываем её карточку
            function focusGroup(id) {
                var item = items[id];
                if (!item || !item.onMap) return;

                map.setCenter(coords(item.group), 15, {
                    duration: 600,
                    timingFunction: 'ease-in-out'
                });

                // Карточку открываем после перелёта, чтобы балун встал точно над меткой
                setTimeout(function () {
                    if (items[id] && items[id].onMap) openBalloon(id);
                }, 650);
            }

            applyFilter();
            fitVisible(false);

            // Ссылка из профиля: map.php#group-5 сразу показывает группу
            var hashMatch = /^#group-(\d+)$/.exec(location.hash);
            if (hashMatch) {
                var hashId = Number(hashMatch[1]);
                if (items[hashId]) {
                    if (currentSport() !== 'all' || currentPeriod() !== 'all' || (searchEl && searchEl.value)) {
                        document.querySelector('input[name="sport"][value="all"]').checked = true;
                        document.querySelector('input[name="time"][value="all"]').checked = true;
                        if (searchEl) searchEl.value = '';
                        applyFilter();
                    }
                    focusGroup(hashId);
                }
            }

            // Клик по группе в списке (делегирование: работает и для новых карточек)
            resultsEl.addEventListener('click', function (event) {
                var link = event.target.closest('.result');
                if (!link) return;
                event.preventDefault();
                focusGroup(Number(link.dataset.group));
                // На телефоне карта над списком: возвращаем её в поле зрения
                mapBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });

            /* ===== Клики по карте ===== */

            map.events.add('click', function (event) {
                closeBalloon();

                // Одиночный клик открывает форму, двойной (зум) — нет
                if (clickTimer) {
                    clearTimeout(clickTimer);
                    clickTimer = null;
                    return;
                }

                var clicked = event.get('coords');

                clickTimer = setTimeout(function () {
                    clickTimer = null;
                    openMarkForm(clicked);
                }, 250);
            });

            map.events.add('dblclick', function () {
                if (clickTimer) {
                    clearTimeout(clickTimer);
                    clickTimer = null;
                }
            });

            /* ===== Фильтры ===== */

            // Показывает/прячет метки и карточки списка (карту не двигает)
            function applyFilter() {
                GROUPS.forEach(function (group) {
                    var item = items[group.id];
                    if (!item) return;

                    var visible = matchesFilters(group);

                    if (visible && !item.onMap) {
                        map.geoObjects.add(item.placemark);
                        item.onMap = true;
                    }
                    if (!visible && item.onMap) {
                        if (activeId === group.id) closeBalloon();
                        map.geoObjects.remove(item.placemark);
                        item.onMap = false;
                    }
                });

                updateList();
            }

            function applyFilterAndFit() {
                closeBalloon();
                applyFilter();
                fitVisible(true);
            }

            // Делегирование: работает и для видов спорта, добавленных уже на странице
            document.addEventListener('change', function (event) {
                if (event.target.matches('input[name="sport"]')) applyFilterAndFit();
            });
            document.querySelectorAll('input[name="time"]').forEach(function (input) {
                input.addEventListener('change', applyFilterAndFit);
            });
            if (searchEl) {
                searchEl.addEventListener('input', applyFilter);
            }

            /* ===== Вступление в группу ===== */

            // Окно входа лежит в разметке ниже скрипта, поэтому ищем его в момент вызова
            function needLogin() {
                var dialog = document.getElementById('authDialog');
                if (dialog && !dialog.open) dialog.showModal();
            }

            // Ловим клик по кнопке в балуне на фазе перехвата: так он сработает
            // независимо от того, как Яндекс обрабатывает клики внутри карты
            document.addEventListener('click', async function (event) {
                if (!(event.target instanceof Element)) return;

                var button = event.target.closest('[data-join]');
                if (!button) return;
                if (!Store.user()) return needLogin();

                button.disabled = true;

                try {
                    var data = await Store.join(Number(button.dataset.join));
                    applyGroup(data.group);

                    if (typeof window.showToast === 'function') {
                        window.showToast('Вы присоединились: ' + data.group.name + ', ' + data.group.time);
                    }
                } catch (error) {
                    if (typeof window.showToast === 'function') window.showToast(error.message);
                    button.disabled = false;
                }
            }, true);

            /* ===== Форма «Поставить метку» ===== */

            var markDialog = document.getElementById('markDialog');
            var markForm = document.getElementById('markForm');
            var markCoords = document.getElementById('markCoords');
            var markError = document.getElementById('markError');
            var markDesc = document.getElementById('markDesc');
            var markDescCount = document.getElementById('markDescCount');
            var sportSelect = document.getElementById('markSport');
            var sportAddBox = document.getElementById('sportAdd');
            var sportNewInput = document.getElementById('sportNew');
            var sportAddBtn = document.getElementById('sportAddBtn');
            var sportFilters = document.getElementById('sportFilters');

            var pendingCoords = null;

            // Текущее время по Минску: метка создаётся на сервере в этом часовом поясе
            function minskNow() {
                try {
                    var parts = new Intl.DateTimeFormat('en-GB', {
                        timeZone: 'Europe/Minsk',
                        hour: '2-digit',
                        minute: '2-digit',
                        hourCycle: 'h23'
                    }).formatToParts(new Date());

                    var result = { hours: 0, minutes: 0 };
                    parts.forEach(function (part) {
                        if (part.type === 'hour') result.hours = Number(part.value);
                        if (part.type === 'minute') result.minutes = Number(part.value);
                    });
                    return result;
                } catch (error) {
                    var date = new Date();
                    return { hours: date.getHours(), minutes: date.getMinutes() };
                }
            }

            function defaultTime() {
                var now = minskNow();
                var total = now.hours * 60 + now.minutes + 60;
                total = Math.ceil(total / 30) * 30 % 1440;
                return D.pad(Math.floor(total / 60)) + ':' + D.pad(total % 60);
            }

            function openMarkForm(point) {
                if (!Store.user()) return needLogin();

                pendingCoords = point;
                markForm.reset();
                markError.hidden = true;

                // В списке выбран тот вид спорта, который включён в фильтре слева
                var sport = currentSport();
                if (sport !== 'all' && sportSelect.querySelector('option[value="' + sport + '"]')) {
                    sportSelect.value = sport;
                }
                sportAddBox.hidden = true;
                sportNewInput.value = '';

                markForm.elements.time.value = defaultTime();
                markCoords.textContent = 'Точка на карте: ' + point[0].toFixed(4) + ', ' + point[1].toFixed(4);
                markDescCount.textContent = '0 / 200';
                markDialog.showModal();
            }

            function showMarkError(text) {
                markError.textContent = text;
                markError.hidden = false;
            }

            markDesc.addEventListener('input', function () {
                markDescCount.textContent = markDesc.value.length + ' / 200';
            });

            /* ===== Новый вид спорта из выпадающего списка ===== */

            // Пункт «+ Добавить вид спорта…» открывает строку для названия
            sportSelect.addEventListener('change', function () {
                var isNew = sportSelect.value === '__new';
                sportAddBox.hidden = !isNew;
                if (isNew) sportNewInput.focus();
            });

            // Новый вид спорта появляется в списке формы и среди фильтров слева
            function registerSport(sport) {
                if (!SPORTS[sport.code]) {
                    SPORTS[sport.code] = sport.name;

                    var option = document.createElement('option');
                    option.value = sport.code;
                    option.textContent = sport.name;
                    sportSelect.insertBefore(option, sportSelect.querySelector('option[value="__new"]'));

                    var label = document.createElement('label');
                    label.className = 'filter';
                    var input = document.createElement('input');
                    input.className = 'filter__input';
                    input.type = 'radio';
                    input.name = 'sport';
                    input.value = sport.code;
                    var text = document.createElement('span');
                    text.className = 'filter__text';
                    text.textContent = sport.name;
                    label.appendChild(input);
                    label.appendChild(text);
                    sportFilters.appendChild(label);
                }

                sportSelect.value = sport.code;
                sportAddBox.hidden = true;
                sportNewInput.value = '';
            }

            async function addSport() {
                var name = sportNewInput.value.trim();
                if (name.length < 2) return showMarkError('Название вида спорта: от 2 символов.');

                sportAddBtn.disabled = true;
                try {
                    var result = await Store.createSport(name);
                    markError.hidden = true;
                    registerSport(result.sport);
                    if (typeof window.showToast === 'function') {
                        window.showToast(result.created
                            ? 'Вид спорта добавлен: ' + result.sport.name
                            : 'Такой вид спорта уже есть: ' + result.sport.name);
                    }
                } catch (error) {
                    showMarkError(error.message);
                } finally {
                    sportAddBtn.disabled = false;
                }
            }

            sportAddBtn.addEventListener('click', addSport);
            sportNewInput.addEventListener('keydown', function (event) {
                if (event.key !== 'Enter') return;
                event.preventDefault(); // Enter здесь добавляет вид спорта, а не отправляет форму метки
                addSport();
            });

            markDialog.addEventListener('click', function (event) {
                var clickedBackdrop = event.target === markDialog;
                var clickedClose = event.target.closest('[data-close]');
                if (clickedBackdrop || clickedClose) markDialog.close();
            });

            markDialog.addEventListener('close', function () {
                pendingCoords = null;
            });

            markForm.addEventListener('submit', async function (event) {
                event.preventDefault();
                if (!pendingCoords) return;

                var data = new FormData(markForm);
                var sport = data.get('markSport');
                var time = String(data.get('time') || '');
                var total = Number(data.get('total'));
                var description = String(data.get('desc') || '').trim();

                if (!SPORTS[sport]) return showMarkError('Выберите вид спорта из списка или добавьте новый.');
                if (!/^\d{2}:\d{2}$/.test(time)) return showMarkError('Укажите время встречи.');
                if (!Number.isInteger(total) || total < 2 || total > 30) {
                    return showMarkError('Количество человек: от 2 до 30.');
                }

                var submitButton = markForm.querySelector('button[type="submit"]');
                if (submitButton) submitButton.disabled = true;

                try {
                    var result = await Store.createGroup({
                        sport: sport,
                        time: time,
                        total: total,
                        desc: description,
                        lat: pendingCoords[0],
                        lng: pendingCoords[1]
                    });

                    markDialog.close();
                    placeGroup(result.group);
                } catch (error) {
                    showMarkError(error.message);
                } finally {
                    if (submitButton) submitButton.disabled = false;
                }
            });

            // Новая метка: на карту, в список и сразу показываем её
            function placeGroup(group) {
                GROUPS.push(group);
                addGroup(group);
                resultsEl.insertBefore(createListItem(group), resultsEl.firstChild);

                // Сбрасываем фильтры, чтобы новая метка точно была видна
                var sportAll = document.querySelector('input[name="sport"][value="all"]');
                var timeAll = document.querySelector('input[name="time"][value="all"]');
                if (sportAll) sportAll.checked = true;
                if (timeAll) timeAll.checked = true;
                if (searchEl) searchEl.value = '';

                applyFilter();
                focusGroup(group.id);

                if (typeof window.showToast === 'function') {
                    window.showToast('Метка поставлена');
                }
            }
        } catch (error) {
            console.error(error);
            showError('Карта не запустилась. Проверьте ключ Яндекс.Карт в includes/config.php ' +
                'и ограничение по домену в кабинете разработчика.');
        }
    }
})();