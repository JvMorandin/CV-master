(function () {
    const STORAGE_KEY = 'cv-language';
    const URL_QUERY_KEY = 'lang';
    const picker = document.querySelector('.language-picker');
    const toggle = document.getElementById('language-toggle');
    const menu = document.getElementById('language-menu');
    const code = document.querySelector('.language-code');

    if (!picker || !toggle || !menu) return;

    function readPreference() {
        try {
            return localStorage.getItem(STORAGE_KEY);
        } catch (error) {
            return null;
        }
    }

    function savePreference(language) {
        try {
            localStorage.setItem(STORAGE_KEY, language);
        } catch (error) {
            // The language can still switch for the current visit.
        }
    }

    const pages = {
        ptShort: 'cv-resumido-PTBR.html',
        enShort: 'cv-resumido.html',
        ptComplete: 'index.html',
        enComplete: 'cv-completo.html'
    };

    function detectLanguage() {
        const browserLanguages = navigator.languages && navigator.languages.length
            ? navigator.languages
            : [navigator.language || 'pt-BR'];

        return browserLanguages.some(function (language) {
            return /^pt(?:[-_]|$)/i.test(language);
        }) ? 'pt-BR' : 'en';
    }

    function getCurrentFormat() {
        const file = window.location.pathname.split('/').pop().toLowerCase();
        return file === 'cv-resumido.html' || file === 'cv-resumido-ptbr.html'
            ? 'short'
            : 'complete';
    }

    function getStoredOrDetectedLanguage() {
        const params = new URLSearchParams(window.location.search);
        const queryLanguage = params.get(URL_QUERY_KEY);

        if (queryLanguage) {
            const normalized = /^pt/i.test(queryLanguage) ? 'pt-BR' : 'en';
            savePreference(normalized);
            return normalized;
        }

        const stored = readPreference();
        if (stored === 'pt-BR' || stored === 'en') return stored;

        const detected = detectLanguage();
        savePreference(detected);
        return detected;
    }

    function getTargetPage(language, format) {
        if (language === 'pt-BR') {
            return format === 'short' ? pages.ptShort : pages.ptComplete;
        }
        return format === 'short' ? pages.enShort : pages.enComplete;
    }

    function updatePicker(language) {
        code.textContent = language === 'pt-BR' ? 'PT-BR' : 'EN';
        toggle.setAttribute(
            'aria-label',
            language === 'pt-BR' ? 'Idioma atual: Portugues. Alterar idioma' : 'Current language: English. Change language'
        );

        menu.querySelectorAll('[data-language]').forEach(function (button) {
            const active = button.dataset.language === language;
            button.classList.toggle('active', active);
            button.setAttribute('aria-current', active ? 'true' : 'false');
        });
    }

    const language = getStoredOrDetectedLanguage();
    const format = getCurrentFormat();
    const currentFile = window.location.pathname.split('/').pop().toLowerCase();
    const targetPage = getTargetPage(language, format).toLowerCase();

    updatePicker(language);

    if (currentFile !== targetPage) {
        const url = new URL(targetPage, window.location.href);
        url.searchParams.set(URL_QUERY_KEY, language);
        window.location.replace(url.href);
        return;
    }

    toggle.addEventListener('click', function () {
        const open = picker.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    menu.querySelectorAll('[data-language]').forEach(function (button) {
        button.addEventListener('click', function () {
            const nextLanguage = button.dataset.language;
            savePreference(nextLanguage);

            const url = new URL(getTargetPage(nextLanguage, format), window.location.href);
            url.searchParams.set(URL_QUERY_KEY, nextLanguage);
            window.location.assign(url.href);
        });
    });

    document.addEventListener('click', function (event) {
        if (!picker.contains(event.target)) {
            picker.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            picker.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
            toggle.focus();
        }
    });
})();
