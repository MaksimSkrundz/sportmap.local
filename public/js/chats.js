(function () {
    'use strict';

    var MIN = 60000;
    var CHAT_WINDOW = 120 * MIN;
    var DAY = 24 * 60 * MIN;
    var Store = window.SportStore;

    var listEl = document.getElementById('chatList');
    var emptyEl = document.getElementById('chatsEmpty');
    var emptyTitle = document.getElementById('chatsEmptyTitle');
    var emptyText = document.getElementById('chatsEmptyText');
    var emptyLink = document.getElementById('chatsEmptyLink');
    var tabsEl = document.getElementById('chatTabs');
    var tabActive = document.getElementById('tabActive');
    var tabArchive = document.getElementById('tabArchive');
    var chatsEl = document.getElementById('chats');
    var convEl = document.getElementById('conv');
    var placeholderEl = document.getElementById('convPlaceholder');
    var titleEl = document.getElementById('convTitle');
    var metaEl = document.getElementById('convMeta');
    var timerEl = document.getElementById('convTimer');
    var timerLabel = document.getElementById('timerLabel');
    var timerValue = document.getElementById('timerValue');
    var messagesEl = document.getElementById('convMessages');
    var noticeEl = document.getElementById('convNotice');
    var formEl = document.getElementById('convForm');
    var inputEl = document.getElementById('convInput');
    var sendBtn = document.getElementById('convSend');
    var backBtn = document.getElementById('convBack');
    var membersEl = document.getElementById('members');
    var membersToggle = document.getElementById('membersToggle');
    var membersPanel = document.getElementById('membersPanel');
    var membersList = document.getElementById('membersList');
    var membersCount = document.getElementById('membersCount');

    var chats = [];
    var archive = [];
    var mode = 'active';
    var archiveLoaded = false;
    var archiveLoading = false;
    var activeId = null;
    var lastStates = {};
    var isGuest = false;

    function pad(number) {
        return number < 10 ? '0' + number : String(number);
    }

    // Время и дату показываем по Минску, чтобы они совпадали с меткой на карте
    var timeFormat = null;
    var dateFormat = null;
    try {
        timeFormat = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Europe/Minsk',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
        });
        dateFormat = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Europe/Minsk',
            day: 'numeric',
            month: 'long'
        });
    } catch (error) {
        timeFormat = null;
        dateFormat = null;
    }

    function clock(value) {
        var date = new Date(value);
        if (timeFormat) return timeFormat.format(date);
        return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    // Дата открытия чата: за 2 часа до встречи
    function openDate(chat) {
        var date = new Date(startOf(chat) - CHAT_WINDOW);
        if (dateFormat) return dateFormat.format(date);
        return pad(date.getDate()) + '.' + pad(date.getMonth() + 1);
    }

    function startOf(chat) {
        return new Date(chat.startsAt).getTime();
    }

    // 'upcoming' — ещё не открылся, 'open' — идёт, 'closed' — закрыт
    function stateOf(chat) {
        var now = Date.now();
        var start = startOf(chat);
        if (now < start - CHAT_WINDOW) return 'upcoming';
        if (now < start) return 'open';
        return 'closed';
    }

    function fmtDuration(ms) {
        var total = Math.max(0, Math.ceil(ms / 1000));
        var hours = Math.floor(total / 3600);
        var minutes = Math.floor((total % 3600) / 60);
        var seconds = total % 60;
        return hours > 0
            ? hours + ':' + pad(minutes) + ':' + pad(seconds)
            : pad(minutes) + ':' + pad(seconds);
    }

    // 1 день, 2 дня, 5 дней
    function daysLabel(days) {
        var mod10 = days % 10;
        var mod100 = days % 100;
        if (mod10 === 1 && mod100 !== 11) return days + ' день';
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return days + ' дня';
        return days + ' дней';
    }

    function currentList() {
        return mode === 'archive' ? archive : chats;
    }

    function everyChat() {
        return chats.concat(archive);
    }

    function findChat(id) {
        var lists = [chats, archive];
        for (var l = 0; l < lists.length; l++) {
            for (var i = 0; i < lists[l].length; i++) {
                if (lists[l][i].id === id) return lists[l][i];
            }
        }
        return null;
    }

    function inArchive(id) {
        return archive.some(function (chat) {
            return chat.id === id;
        });
    }

    // Открыли ссылку #chat-1: показываем ту вкладку, где этот чат лежит
    function syncModeToChat(id) {
        if (id === null || !findChat(id)) return;
        var target = inArchive(id) ? 'archive' : 'active';
        if (mode !== target) {
            mode = target;
            updateTabs();
            renderList();
        }
    }

    var STATE_CHIP = {
        open: { text: 'Чат открыт', cls: 'chip--soft' },
        upcoming: { text: 'Откроется', cls: 'chip--amber' },
        closed: { text: 'Закрыт', cls: 'chip--full' }
    };

    function previewOf(chat, state) {
        if (state === 'upcoming') {
            return 'Откроется в ' + clock(startOf(chat) - CHAT_WINDOW);
        }
        var last = chat.lastMessage;
        if (!last) return 'Сообщений пока нет';
        return (last.own ? 'Вы: ' : last.from + ': ') + last.text;
    }

    function setDefaultEmpty() {
        emptyTitle.textContent = 'Пока нет чатов';
        emptyText.textContent = 'Присоединитесь к группе на карте, и её чат появится здесь.';
        emptyLink.textContent = 'Открыть карту';
        emptyLink.href = Store.url('map.php');
        emptyLink.hidden = false;
    }

    function setArchiveEmpty() {
        emptyTitle.textContent = archiveLoading ? 'Загрузка…' : 'Пока нет прошедших чатов';
        emptyText.textContent = archiveLoading
            ? 'Загружаем архив чатов.'
            : 'Здесь появятся чаты встреч, которые уже прошли.';
        emptyLink.hidden = true;
    }

    function showGuest() {
        isGuest = true;
        chats = [];
        archive = [];
        archiveLoaded = false;
        archiveLoading = false;
        mode = 'active';
        activeId = null;
        listEl.innerHTML = '';
        tabsEl.hidden = true;
        chatsEl.classList.remove('chats--conv');
        convEl.hidden = true;
        placeholderEl.hidden = true;
        emptyEl.hidden = false;
        emptyTitle.textContent = 'Войдите в аккаунт';
        emptyText.textContent = 'Чтобы видеть чаты своих групп, войдите или зарегистрируйтесь.';
        emptyLink.textContent = 'Войти';
        emptyLink.href = Store.url('login.php');
        emptyLink.hidden = false;
    }

    /* ===== Список ===== */

    function renderList() {
        var items = currentList();
        listEl.innerHTML = '';

        items.forEach(function (chat) {
            var state = stateOf(chat);
            var chip = STATE_CHIP[state];
            var last = chat.lastMessage;

            var li = document.createElement('li');
            var link = document.createElement('a');
            link.className = 'chat-item chat-item--' + state + (chat.id === activeId ? ' chat-item--active' : '');
            link.href = '#chat-' + chat.id;
            link.dataset.chat = chat.id;

            var avatar = document.createElement('span');
            avatar.className = 'chat-item__avatar';
            avatar.textContent = chat.name.charAt(0);

            var body = document.createElement('span');
            body.className = 'chat-item__body';

            var row = document.createElement('span');
            row.className = 'chat-item__row';

            var name = document.createElement('span');
            name.className = 'chat-item__name';
            name.textContent = chat.name;

            var time = document.createElement('span');
            time.className = 'chat-item__time';
            time.textContent = last && state !== 'upcoming' ? clock(last.at) : clock(chat.startsAt);

            row.appendChild(name);
            row.appendChild(time);

            var preview = document.createElement('span');
            preview.className = 'chat-item__preview';
            preview.textContent = previewOf(chat, state);

            var badge = document.createElement('span');
            badge.className = 'chip ' + chip.cls;
            badge.textContent = state === 'upcoming'
                ? chip.text + ' ' + openDate(chat)
                : chip.text;

            body.appendChild(row);
            body.appendChild(preview);
            body.appendChild(badge);
            link.appendChild(avatar);
            link.appendChild(body);
            li.appendChild(link);
            listEl.appendChild(li);
        });

        emptyEl.hidden = items.length > 0;
        if (!isGuest) {
            if (mode === 'archive') {
                setArchiveEmpty();
            } else {
                setDefaultEmpty();
            }
        }
    }

    /* ===== Переписка ===== */

    function messageEl(message) {
        var div = document.createElement('div');
        div.className = 'msg' + (message.own ? ' msg--own' : '');

        if (!message.own) {
            var author = document.createElement('span');
            author.className = 'msg__author';
            author.textContent = message.from;
            div.appendChild(author);
        }

        var text = document.createElement('span');
        text.className = 'msg__text';
        text.textContent = message.text;

        var time = document.createElement('span');
        time.className = 'msg__time';
        time.textContent = clock(message.at);

        div.appendChild(text);
        div.appendChild(time);
        return div;
    }

    function systemEl(text) {
        var div = document.createElement('div');
        div.className = 'msg msg--system';
        div.textContent = text;
        return div;
    }

    function scrollDown() {
        messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    /* ===== Участники чата ===== */

    function closeMembers() {
        membersPanel.hidden = true;
        membersToggle.setAttribute('aria-expanded', 'false');
    }

    function renderMembers(chat) {
        var people = Array.isArray(chat.participants) ? chat.participants : null;
        membersCount.textContent = people ? people.length : chat.members;
        membersList.innerHTML = '';

        if (!people) {
            var loading = document.createElement('li');
            loading.className = 'members__empty';
            loading.textContent = 'Загрузка участников…';
            membersList.appendChild(loading);
            return;
        }

        if (!people.length) {
            var empty = document.createElement('li');
            empty.className = 'members__empty';
            empty.textContent = 'В группе пока никого нет';
            membersList.appendChild(empty);
            return;
        }

        people.forEach(function (person) {
            var li = document.createElement('li');
            li.className = 'member';

            var avatar = document.createElement('span');
            avatar.className = 'member__avatar';
            avatar.textContent = person.name.charAt(0).toUpperCase();

            var name = document.createElement('span');
            name.className = 'member__name';
            name.textContent = person.name;

            li.appendChild(avatar);
            li.appendChild(name);

            if (person.creator || person.me) {
                var tag = document.createElement('span');
                tag.className = 'member__tag';
                tag.textContent = person.creator ? 'организатор' : 'вы';
                li.appendChild(tag);
            }

            membersList.appendChild(li);
        });
    }

    membersToggle.addEventListener('click', function (event) {
        event.stopPropagation();
        var willOpen = membersPanel.hidden;
        membersPanel.hidden = !willOpen;
        membersToggle.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', function (event) {
        if (!membersEl.contains(event.target)) closeMembers();
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') closeMembers();
    });

    function renderConv(chat) {
        var state = stateOf(chat);

        titleEl.textContent = chat.name;
        metaEl.textContent = 'Встреча ' + (chat.dateLabel ? chat.dateLabel.toLowerCase() + ', ' : '') +
            'в ' + clock(chat.startsAt) + ' · ' + chat.members + ' из ' + chat.total;

        renderMembers(chat);
        messagesEl.innerHTML = '';

        if (state === 'upcoming') {
            messagesEl.appendChild(systemEl('Чат откроется в ' + clock(startOf(chat) - CHAT_WINDOW)));
        } else if (!chat.messages) {
            messagesEl.appendChild(systemEl('Загрузка сообщений…'));
        } else {
            messagesEl.appendChild(systemEl('Чат открылся в ' + clock(startOf(chat) - CHAT_WINDOW) +
                '. Договоритесь, где встретитесь.'));
            chat.messages.forEach(function (message) {
                messagesEl.appendChild(messageEl(message));
            });
            if (state === 'closed') {
                messagesEl.appendChild(systemEl(mode === 'archive'
                    ? 'Встреча прошла, чат закрыт'
                    : 'Чат закрыт, встреча началась'));
            }
        }

        var loaded = Array.isArray(chat.messages);
        var canWrite = state === 'open' && loaded;
        inputEl.disabled = !canWrite;
        sendBtn.disabled = !canWrite;
        inputEl.placeholder = canWrite
            ? 'Напишите сообщение'
            : (state === 'open' ? 'Загрузка чата…' : 'Писать пока нельзя');
        noticeEl.hidden = canWrite;

        if (state === 'upcoming') {
            noticeEl.textContent = 'Писать можно за 2 часа до встречи, с ' +
                clock(startOf(chat) - CHAT_WINDOW) + '.';
        }
        if (state === 'closed') {
            noticeEl.textContent = mode === 'archive'
                ? 'Встреча прошла. История сообщений доступна только для чтения.'
                : 'Чат закрыт. Он работает только до начала встречи.';
        }

        updateTimer(chat);
        scrollDown();
    }

    function updateTimer(chat) {
        var state = stateOf(chat);
        var now = Date.now();
        timerEl.className = 'timer';

        if (state === 'open') {
            var left = startOf(chat) - now;
            timerLabel.textContent = 'Чат закроется через';
            timerValue.textContent = fmtDuration(left);
            timerEl.classList.add(left < 10 * MIN ? 'timer--warn' : 'timer--open');
        } else if (state === 'upcoming') {
            var untilOpen = startOf(chat) - CHAT_WINDOW - now;
            timerLabel.textContent = 'Чат откроется через';
            timerValue.textContent = untilOpen > 2 * DAY
                ? daysLabel(Math.floor(untilOpen / DAY))
                : fmtDuration(untilOpen);
        } else {
            timerLabel.textContent = 'Чат закрыт';
            timerValue.textContent = '';
        }
    }

    /* ===== Выбор чата и адрес (#chat-1) ===== */

    function isDesktop() {
        return window.matchMedia('(min-width: 768px)').matches;
    }

    function parseHash() {
        var match = /^#chat-(\d+)$/.exec(location.hash);
        return match ? Number(match[1]) : null;
    }

    async function loadMessages(chat) {
        if (Array.isArray(chat.messages) || chat.loading) return;

        chat.loading = true;

        try {
            var data = await Store.chats(chat.id);
            Object.assign(chat, data.chat);
        } catch (error) {
            if (error.status === 401) {
                showGuest();
                return;
            }
            window.showToast(error.message);
        } finally {
            chat.loading = false;
        }
    }

    function updateTabs() {
        var archiveMode = mode === 'archive';
        tabActive.classList.toggle('chat-tab--active', !archiveMode);
        tabArchive.classList.toggle('chat-tab--active', archiveMode);
        tabActive.setAttribute('aria-selected', String(!archiveMode));
        tabArchive.setAttribute('aria-selected', String(archiveMode));
    }

    async function loadArchive() {
        if (archiveLoaded || archiveLoading) return;

        archiveLoading = true;
        renderList();

        try {
            var data = await Store.archiveChats();
            archive = data.chats || [];
            archive.forEach(function (chat) {
                lastStates[chat.id] = stateOf(chat);
            });
            archiveLoaded = true;
        } catch (error) {
            if (error.status === 401) {
                showGuest();
                return;
            }
            window.showToast(error.message);
        } finally {
            archiveLoading = false;
            if (!isGuest) renderList();
        }
    }

    async function switchMode(next) {
        if (mode === next) return;

        mode = next;
        updateTabs();
        history.replaceState(null, '', location.pathname + location.search);
        activeId = null;
        closeMembers();
        chatsEl.classList.remove('chats--conv');
        convEl.hidden = true;
        placeholderEl.hidden = true;
        renderList();

        if (mode === 'archive') {
            await loadArchive();
        }
        if (mode !== next) return;

        var items = currentList();
        if (isDesktop() && items.length) {
            showChat(items[0].id);
        }
    }

    tabActive.addEventListener('click', function () {
        switchMode('active');
    });

    tabArchive.addEventListener('click', function () {
        switchMode('archive');
    });

    async function showChat(id) {
        var chat = id === null ? null : findChat(id);

        // На компьютере всегда показываем какой-нибудь чат
        if (!chat && isDesktop() && currentList().length) {
            chat = currentList()[0];
            history.replaceState(null, '', '#chat-' + chat.id);
        }

        activeId = chat ? chat.id : null;
        closeMembers();
        chatsEl.classList.toggle('chats--conv', !!chat);
        convEl.hidden = !chat;
        placeholderEl.hidden = !!chat || !chats.length || !isDesktop();

        renderList();

        if (!chat) return;

        renderConv(chat);

        if (!Array.isArray(chat.messages)) {
            await loadMessages(chat);
            if (activeId === chat.id) {
                renderConv(chat);
                renderList();
            }
        }
    }

    window.addEventListener('hashchange', async function () {
        var id = parseHash();

        if (id !== null && !findChat(id)) {
            await loadArchive();
        }
        syncModeToChat(id);

        showChat(id);
    });

    // Переход между телефоном и компьютером (а не любое изменение размера окна)
    window.matchMedia('(min-width: 768px)').addEventListener('change', function () {
        showChat(activeId === null ? parseHash() : activeId);
    });

    // Назад на телефоне: возвращаемся к списку, не покидая страницу
    backBtn.addEventListener('click', function () {
        history.replaceState(null, '', location.pathname + location.search);
        showChat(null);
    });

    /* ===== Отправка сообщения ===== */

    formEl.addEventListener('submit', async function (event) {
        event.preventDefault();

        var chat = findChat(activeId);
        var text = inputEl.value.trim();
        if (!chat || !text || stateOf(chat) !== 'open' || !Array.isArray(chat.messages)) return;

        sendBtn.disabled = true;

        try {
            var data = await Store.sendMessage(chat.id, text);

            chat.messages = chat.messages || [];
            chat.messages.push(data.message);
            chat.lastMessage = data.message;

            messagesEl.appendChild(messageEl(data.message));
            inputEl.value = '';
            scrollDown();
            renderList();
            inputEl.focus();
        } catch (error) {
            if (error.status === 401) {
                showGuest();
                return;
            }
            window.showToast(error.message);
        } finally {
            sendBtn.disabled = stateOf(chat) !== 'open';
        }
    });

    /* ===== Автообновление сообщений ===== */

    var POLL_MS = 3000;
    var polling = false;

    function lastIdOf(chat) {
        var list = chat.messages;
        return list && list.length ? list[list.length - 1].id : 0;
    }

    function nearBottom() {
        return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 80;
    }

    async function pollMessages() {
        var chat = findChat(activeId);
        if (polling || document.hidden || !chat || !Array.isArray(chat.messages)) return;

        var state = stateOf(chat);
        // Пока чат не открыт, опрашивать нечего; после закрытия делаем один последний опрос
        if (state === 'upcoming' || (state === 'closed' && chat.finalPoll)) return;

        polling = true;
        try {
            var data = await Store.newMessages(chat.id, lastIdOf(chat));

            // Своё сообщение могло уже добавиться после отправки, поэтому отсекаем дубли
            var known = lastIdOf(chat);
            var fresh = (data.messages || []).filter(function (m) { return m.id > known; });

            if (fresh.length) {
                var stick = nearBottom();
                fresh.forEach(function (m) {
                chat.messages.push(m);
                    if (activeId === chat.id && state !== 'closed') {
                        messagesEl.appendChild(messageEl(m));
                }
                });
                chat.lastMessage = fresh[fresh.length - 1];

                if (activeId === chat.id) {
                    if (state === 'closed') renderConv(chat);
                    else if (stick) scrollDown();
                }
                renderList();
            }
            if (state === 'closed') chat.finalPoll = true;
        } catch (error) {
            if (error.status === 401) showGuest();
            // остальные ошибки (сеть и т. п.) молча игнорируем, попробуем в следующий раз
        } finally {
        polling = false;
        }
    }

    setInterval(pollMessages, POLL_MS);

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) pollMessages();
    });
    
    /* ===== Таймер: раз в секунду ===== */

    setInterval(function () {
        var changed = false;

        everyChat().forEach(function (chat) {
            var state = stateOf(chat);
            if (lastStates[chat.id] !== state) {
                lastStates[chat.id] = state;
                changed = true;
            }
        });

        var chat = findChat(activeId);
        if (changed) {
            if (chat) {
                renderConv(chat);

                // Чат только что открылся, а сообщения ещё не загружены
                if (stateOf(chat) !== 'upcoming' && !Array.isArray(chat.messages)) {
                    loadMessages(chat).then(function () {
                        if (activeId === chat.id) {
                            renderConv(chat);
                            renderList();
                        }
                    });
                }
            }
            renderList();
        } else if (chat) {
            updateTimer(chat);
        }
    }, 1000);

    async function load() {
        if (!Store.user()) {
            showGuest();
            return;
        }

        try {
            var data = await Store.chats();
            chats = data.chats || [];
            chats.forEach(function (chat) {
                lastStates[chat.id] = stateOf(chat);
            });

            tabsEl.hidden = false;
            updateTabs();

            // Ссылка на старый чат: подгружаем архив, чтобы #chat-1 открывался
            var hashId = parseHash();
            if (hashId !== null && !findChat(hashId)) {
                await loadArchive();
            }
            syncModeToChat(hashId);

            renderList();
            await showChat(hashId);
        } catch (error) {
            if (error.status === 401) {
                showGuest();
                return;
            }
            window.showToast(error.message);
            renderList();
        }
    }

    load();
})();
