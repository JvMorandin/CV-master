/*
 * language-switcher.js
 * Controla três recursos compartilhados entre todas as páginas do currículo:
 * 1. Detecção, persistência e troca de idioma (PT-BR / EN) entre versões resumida e completa.
 * 2. Cópia rápida de contatos (e-mail/WhatsApp) com notificação toast.
 * 3. Modal de prévia do PDF A4 clonando a seção oculta #print-cv e acionando window.print().
 */
(function () {
    // Chaves usadas no localStorage e na query string (?lang=pt-BR ou ?lang=en)
    const STORAGE_KEY = 'cv-language';
    const URL_QUERY_KEY = 'lang';

    // Elementos do seletor de idioma no cabeçalho
    const picker = document.querySelector('.language-picker');
    const toggle = document.getElementById('language-toggle');
    const menu = document.getElementById('language-menu');
    const code = document.querySelector('.language-code');

    if (!picker || !toggle || !menu) return;

    // Lê/salva a preferência no localStorage (com try/catch para navegação restrita)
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
            // Sem localStorage, a troca ainda funciona normalmente na visita atual.
        }
    }

    // Mapeamento dos 4 arquivos HTML (2 idiomas × 2 formatos)
    const pages = {
        ptShort: 'cv-resumido-PTBR.html',
        enShort: 'cv-resumido.html',
        ptComplete: 'index.html',
        enComplete: 'cv-completo.html'
    };

    // Detecta o idioma do navegador; qualquer variante "pt" cai em pt-BR, o restante em en
    function detectLanguage() {
        const browserLanguages = navigator.languages && navigator.languages.length
            ? navigator.languages
            : [navigator.language || 'pt-BR'];

        return browserLanguages.some(function (language) {
            return /^pt(?:[-_]|$)/i.test(language);
        }) ? 'pt-BR' : 'en';
    }

    // Descobre se a página atual é a versão resumida ou completa pelo nome do arquivo
    function getCurrentFormat() {
        const file = window.location.pathname.split('/').pop().toLowerCase();
        return file === 'cv-resumido.html' || file === 'cv-resumido-ptbr.html'
            ? 'short'
            : 'complete';
    }

    // Prioridade: 1) parâmetro ?lang= na URL, 2) localStorage, 3) idioma do navegador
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

    // Retorna o nome do arquivo HTML correspondente ao par (idioma, formato)
    function getTargetPage(language, format) {
        if (language === 'pt-BR') {
            return format === 'short' ? pages.ptShort : pages.ptComplete;
        }
        return format === 'short' ? pages.enShort : pages.enComplete;
    }

    // Atualiza o texto do botão e os estados ARIA do menu de idiomas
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

    // Execução inicial: sincroniza seletor e redireciona se o arquivo não bater com o idioma salvo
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

    // Abre/fecha o dropdown de idiomas
    toggle.addEventListener('click', function () {
        const open = picker.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    // Troca de idioma mantendo o formato atual (resumido ou completo)
    menu.querySelectorAll('[data-language]').forEach(function (button) {
        button.addEventListener('click', function () {
            const nextLanguage = button.dataset.language;
            savePreference(nextLanguage);

            const url = new URL(getTargetPage(nextLanguage, format), window.location.href);
            url.searchParams.set(URL_QUERY_KEY, nextLanguage);
            window.location.assign(url.href);
        });
    });

    // Fecha o dropdown ao clicar fora dele
    document.addEventListener('click', function (event) {
        if (!picker.contains(event.target)) {
            picker.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }
    });

    // Fecha dropdown de idiomas e modal de PDF com a tecla Escape
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            if (picker.classList.contains('open')) {
                picker.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
                toggle.focus();
            }
            closePdfPreview();
        }
    });

    // Toast reutilizável para feedback de cópia (e-mail / WhatsApp)
    let toast = document.querySelector('.feedback-toast');

    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'feedback-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
    }

    let toastTimeout;

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('visible');
        window.clearTimeout(toastTimeout);
        toastTimeout = window.setTimeout(function () {
            toast.classList.remove('visible');
        }, 2200);
    }

    // Fallback legado para navegadores/contextos sem Clipboard API (ex.: file://)
    function fallbackCopy(text) {
        const input = document.createElement('textarea');
        input.value = text;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(input);
        return copied;
    }

    async function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
        return fallbackCopy(text);
    }

    // Ícone SVG de confirmação exibido temporariamente após copiar um contato
    const CHECK_ICON =
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">' +
            '<path d="m20 6-11 11-5-5"></path>' +
        '</svg>';

    // Conecta todos os botões com atributo data-copy="valor"
    document.querySelectorAll('[data-copy]').forEach(function (button) {
        const originalMarkup = button.innerHTML;
        let resetTimer;

        button.addEventListener('click', async function () {
            const text = button.dataset.copy;
            const isEnglish = document.documentElement.lang.toLowerCase().startsWith('en');

            try {
                await copyText(text);
                button.classList.add('copied');
                window.clearTimeout(resetTimer);

                if (button.classList.contains('resume-copy')) {
                    const originalText = button.textContent;
                    button.textContent = isEnglish ? 'Copied' : 'Copiado';
                    resetTimer = window.setTimeout(function () {
                        button.textContent = originalText;
                        button.classList.remove('copied');
                    }, 1800);
                } else {
                    button.innerHTML = CHECK_ICON;
                    resetTimer = window.setTimeout(function () {
                        button.innerHTML = originalMarkup;
                        button.classList.remove('copied');
                    }, 1800);
                }

                showToast(
                    text.includes('@')
                        ? (isEnglish ? 'Email copied' : 'E-mail copiado')
                        : (isEnglish ? 'WhatsApp number copied' : 'WhatsApp copiado')
                );
            } catch (error) {
                showToast(isEnglish ? 'Could not copy' : 'Não foi possível copiar');
            }
        });
    });

    // Barra fina de progresso de leitura no topo + destaque discreto do cabeçalho ao rolar
    const topbar = document.querySelector('.topbar');
    const progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progressBar);

    let scrollFrame;

    function updateScrollChrome() {
        const scrollTop = window.scrollY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;

        progressBar.style.transform = 'scaleX(' + ratio + ')';
        if (topbar) {
            topbar.classList.toggle('scrolled', scrollTop > 12);
        }
    }

    window.addEventListener('scroll', function () {
        window.cancelAnimationFrame(scrollFrame);
        scrollFrame = window.requestAnimationFrame(updateScrollChrome);
    }, { passive: true });
    window.addEventListener('resize', updateScrollChrome, { passive: true });
    updateScrollChrome();

    // Botão "Baixar PDF" abre primeiro a prévia em folha A4
    const printButton = document.getElementById('print-button');
    if (printButton) {
        printButton.addEventListener('click', function () {
            const isEnglish = document.documentElement.lang.toLowerCase().startsWith('en');
            openPdfPreview(isEnglish);
        });
    }

    // Cria (na primeira vez) e preenche o modal de prévia clonando o conteúdo de #print-cv
    function openPdfPreview(isEnglish) {
        let modal = document.querySelector('.pdf-preview-modal');

        if (!modal) {
            modal = document.createElement('div');
            modal.className = 'pdf-preview-modal';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.setAttribute('aria-label', isEnglish ? 'PDF preview' : 'Prévia do PDF');
            modal.innerHTML =
                '<div class="pdf-preview-backdrop" data-pdf-close></div>' +
                '<section class="pdf-preview-shell">' +
                    '<header class="pdf-preview-toolbar">' +
                        '<div>' +
                            '<strong class="pdf-preview-title"></strong>' +
                            '<small class="pdf-preview-meta"></small>' +
                        '</div>' +
                        '<div class="pdf-preview-actions">' +
                            '<button type="button" class="pdf-preview-close" data-pdf-close></button>' +
                            '<button type="button" class="pdf-preview-print"></button>' +
                        '</div>' +
                    '</header>' +
                    '<div class="pdf-preview-scroll">' +
                        '<div class="pdf-preview-sheet"></div>' +
                    '</div>' +
                '</section>';
            document.body.appendChild(modal);
        }

        const source = document.getElementById('print-cv');
        const sheet = modal.querySelector('.pdf-preview-sheet');
        sheet.replaceChildren();

        if (source) {
            const preview = source.cloneNode(true);
            preview.removeAttribute('id');
            preview.setAttribute('aria-hidden', 'false');
            sheet.appendChild(preview);
        }

        modal.querySelector('.pdf-preview-title').textContent =
            isEnglish ? 'PDF Preview' : 'Prévia do PDF';
        modal.querySelector('.pdf-preview-meta').textContent =
            (isEnglish ? 'A4 · 1 page · ' : 'A4 · 1 página · ') +
            (isEnglish ? 'English' : 'Português');
        modal.querySelector('.pdf-preview-close').textContent =
            isEnglish ? 'Close' : 'Fechar';
        modal.querySelector('.pdf-preview-print').textContent =
            isEnglish ? 'Print / Save PDF' : 'Imprimir / Salvar PDF';

        modal.classList.add('open');
        document.body.style.overflow = 'hidden';

        modal.querySelectorAll('[data-pdf-close]').forEach(function (element) {
            element.onclick = closePdfPreview;
        });

        // Troca temporariamente document.title para sugerir um nome limpo ao salvar como PDF
        modal.querySelector('.pdf-preview-print').onclick = function () {
            const originalTitle = document.title;
            document.title = 'Joao-Vitor-Morandin-QA-Analyst';
            window.addEventListener('afterprint', function () {
                document.title = originalTitle;
            }, { once: true });
            closePdfPreview();
            window.print();
        };
    }

    function closePdfPreview() {
        const modal = document.querySelector('.pdf-preview-modal');
        if (!modal) return;
        modal.classList.remove('open');
        document.body.style.overflow = '';
    }
})();
