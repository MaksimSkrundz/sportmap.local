(function () {
    'use strict';

    var el = null;
    var timer = null;

    window.showToast = function (text) {
        if (!el) {
            el = document.createElement('div');
            el.className = 'toast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.textContent = text;
        el.classList.remove('toast--show');
        void el.offsetWidth;
        el.classList.add('toast--show');
        clearTimeout(timer);
        timer = setTimeout(function () {
            el.classList.remove('toast--show');
        }, 3200);
    };

    if (window.SportStore) {
        var flash = window.SportStore.takeFlash();
        if (flash) window.showToast(flash);
    }
})();
