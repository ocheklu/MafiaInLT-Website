// ===========================
// МОБИЛЬНОЕ МЕНЮ
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    const mobileToggle = document.querySelector('.mobile-menu-toggle');
    const navMenu = document.querySelector('.nav-menu');
    
    if (mobileToggle) {
        mobileToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
            mobileToggle.classList.toggle('active');
            document.body.classList.toggle('menu-open');
        });
        
        // Закрыть меню при клике на ссылку
        const navLinks = document.querySelectorAll('.nav-menu a');
        navLinks.forEach(link => {
            link.addEventListener('click', function() {
                navMenu.classList.remove('active');
                mobileToggle.classList.remove('active');
                document.body.classList.remove('menu-open');
            });
        });
        
        // Закрыть меню при клике вне его
        document.addEventListener('click', function(e) {
            if (!navMenu.contains(e.target) && !mobileToggle.contains(e.target)) {
                navMenu.classList.remove('active');
                mobileToggle.classList.remove('active');
                document.body.classList.remove('menu-open');
            }
        });
    }
});

// ===========================
// ПЕРЕКЛЮЧАТЕЛЬ ЯЗЫКОВ
// ===========================

// Язык определяется по <html lang> — каждая языковая версия живёт
// в своей папке: / (LT), /ru/, /en/. Кнопки — это навигация между ними.
const PAGE_LANG = (document.documentElement.lang || 'lt').slice(0, 2);
let currentLanguage = PAGE_LANG;

// Тексты модалки формы контактов на языке страницы
const UI_TEXT = {
    lt: {
        thanks: 'Ačiū!',
        error: 'Klaida',
        tryAgain: 'Bandykite dar kartą.',
        messageSent: 'Jūsų žinutė išsiųsta. Susisieksime su jumis artimiausiu metu.'
    },
    ru: {
        thanks: 'Спасибо!',
        error: 'Ошибка',
        tryAgain: 'Попробуйте ещё раз.',
        messageSent: 'Ваше сообщение отправлено. Мы свяжемся с вами в ближайшее время.'
    },
    en: {
        thanks: 'Thank you!',
        error: 'Error',
        tryAgain: 'Please try again.',
        messageSent: 'Your message has been sent. We will get back to you shortly.'
    }
};
const T = UI_TEXT[PAGE_LANG] || UI_TEXT.lt;

document.addEventListener('DOMContentLoaded', function() {
    const langButtons = document.querySelectorAll('.lang-btn');

    updateLanguageUI(PAGE_LANG);

    langButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const lang = this.getAttribute('data-lang');
            if (lang === PAGE_LANG) return;
            localStorage.setItem('selectedLanguage', lang);
            const href = langHref(lang);

            // Кому анимации мешают — уходим сразу, без затухания.
            const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (calm) {
                window.location.href = href;
                return;
            }

            const root = document.documentElement;
            root.classList.add('lang-leaving');
            setTimeout(() => { window.location.href = href; }, 170);

            // Страховка: если переход не случился вовсе (файла нет, заблокирован),
            // возвращаем страницу — иначе человек остался бы смотреть в пустоту.
            setTimeout(() => { root.classList.remove('lang-leaving'); }, 2500);
        });
    });
    // Глобус открывает список языков. Своего состояния он не хранит:
    // клик по языку уводит на другую страницу, и кнопка собирается там заново.
    const switcher = document.querySelector('.language-switcher');
    const langTrigger = switcher && switcher.querySelector('.lang-trigger');

    if (langTrigger) {
        const closeLangMenu = () => {
            switcher.classList.remove('open');
            langTrigger.setAttribute('aria-expanded', 'false');
        };

        langTrigger.addEventListener('click', function(e) {
            e.stopPropagation();
            const open = switcher.classList.toggle('open');
            langTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
        });

        document.addEventListener('click', function(e) {
            if (!switcher.contains(e.target)) closeLangMenu();
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') closeLangMenu();
        });

        // Один раз за визит глобус делает оборот и ловит золотой блик — подсказка,
        // что язык можно сменить. Хранилище недоступно — не крутим вовсе.
        let seen = true;
        try {
            seen = sessionStorage.getItem('globeIntro') === '1';
            sessionStorage.setItem('globeIntro', '1');
        } catch (e) {}
        if (!seen && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setTimeout(() => langTrigger.classList.add('globe-intro'), 1000);
            langTrigger.addEventListener('animationend', function(e) {
                if (e.animationName === 'globeSheen') langTrigger.classList.remove('globe-intro');
            });
        }
    }
});

// Строит ссылку на текущую страницу в другой языковой версии.
// Пути относительные — работает и локально (file://), и на хостинге.
function langHref(targetLang) {
    const path = window.location.pathname.replace(/\\/g, '/');
    let file = path.split('/').pop();
    // GitHub Pages отдаёт страницу и без хвоста: /paslaugos = /paslaugos.html
    if (!file) file = 'index.html';
    else if (!file.includes('.')) file += '.html';

    // Где мы находимся: в языковой папке и/или в блоге.
    const inLangDir = /\/(ru|en)\//.test(path);
    const inBlog = /\/straipsniai\//.test(path);

    /* Блог переведён, поэтому со статьи ведём на ту же статью.
       Путь считаем от текущей папки до корня сайта: из /straipsniai/ это
       один уровень, из /ru/straipsniai/ — два. */
    if (inBlog) {
        const up = inLangDir ? '../../' : '../';
        const dir = targetLang === 'lt' ? '' : targetLang + '/';
        return up + dir + 'straipsniai/' + file;
    }

    const up = inLangDir ? '../' : '';
    return targetLang === 'lt' ? up + file : up + targetLang + '/' + file;
}

function updateLanguageUI(lang) {
    const langButtons = document.querySelectorAll('.lang-btn');
    langButtons.forEach(btn => {
        if (btn.getAttribute('data-lang') === lang) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// ===========================
// FAQ АККОРДЕОН
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    const faqQuestions = document.querySelectorAll('.faq-question');
    
    faqQuestions.forEach(question => {
        question.addEventListener('click', function() {
            const isActive = this.classList.contains('active');
            
            // Закрыть все FAQ
            faqQuestions.forEach(q => {
                q.classList.remove('active');
                q.nextElementSibling.style.maxHeight = null;
            });
            
            // Открыть текущий, если он не был активен
            if (!isActive) {
                this.classList.add('active');
                const answer = this.nextElementSibling;
                answer.style.maxHeight = answer.scrollHeight + 'px';
            }
        });
    });
});

// ===========================
// ПЛАВНАЯ ПРОКРУТКА К ЯКОРЯМ
// ===========================

// Куда именно вставать: под sticky-шапкой, с запасом воздуха.
// Высоту шапки берём живьём — она разная на десктопе (113px) и на
// телефоне (61px), а прежние жёсткие 80px не совпадали ни с одной.
function anchorOffsetTop(target) {
    const header = document.querySelector('.navbar');
    const headerH = header ? header.getBoundingClientRect().height : 0;
    const top = target.getBoundingClientRect().top + window.scrollY;
    return Math.max(0, Math.round(top - headerH - 28));
}

// Ведём прокрутку сами, кадр за кадром.
//
// Браузерный scroll-behavior: smooth здесь ненадёжен: Chrome отменяет
// плавную прокрутку, пока догружаются картинки страницы, — по той же
// причине не срабатывает и нативный якорный прыжок. Своя анимация от
// него не зависит: мы просто ставим scrollTop каждый кадр.
//
// getDest — функция, а не число: страница может ещё расти, и цель
// пересчитывается на каждом кадре.
function glideTo(getDest, duration) {
    const from = window.scrollY;
    const span = getDest() - from;
    if (Math.abs(span) < 4) return;

    let cancelled = false;
    const stop = () => { cancelled = true; };
    window.addEventListener('wheel', stop, { once: true, passive: true });
    window.addEventListener('touchstart', stop, { once: true, passive: true });

    const start = performance.now();
    let done = false;

    const step = (now) => {
        if (cancelled) return;
        const p = Math.min(1, (now - start) / duration);
        // ease-out-cubic: трогается заметно, останавливается мягко
        const eased = 1 - Math.pow(1 - p, 3);
        window.scrollTo({ top: from + (getDest() - from) * eased, behavior: 'instant' });
        if (p < 1) requestAnimationFrame(step);
        else done = true;
    };
    requestAnimationFrame(step);

    // Страховка: requestAnimationFrame не вызывается, пока вкладка в
    // фоне. Человек открыл ссылку в новой вкладке, вернулся — и стоит
    // не там, куда шёл. Проверяем и доводим разом.
    setTimeout(() => {
        if (!done && !cancelled) {
            window.scrollTo({ top: getDest(), behavior: 'instant' });
        }
    }, duration + 180);
}

document.addEventListener('DOMContentLoaded', function() {
    const links = document.querySelectorAll('a[href^="#"]');

    links.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href === '#') return;

            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                glideTo(() => anchorOffsetTop(target), 620);
            }
        });
    });
});

// ===========================
// АКТИВНАЯ СТРАНИЦА В НАВИГАЦИИ
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    let currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (!currentPage.includes('.')) currentPage += '.html'; // /paslaugos = /paslaugos.html
    const navLinks = document.querySelectorAll('.nav-menu a');
    
    navLinks.forEach(link => {
        const linkPage = link.getAttribute('href');
        if (linkPage === currentPage || (currentPage === '' && linkPage === 'index.html')) {
            link.classList.add('active');
        }
    });
});

// ===========================
// ЭКСПОРТ ДЛЯ ИСПОЛЬЗОВАНИЯ В ДРУГИХ МОДУЛЯХ
// ===========================

window.getCurrentLanguage = function() {
    return currentLanguage;
};

// ===========================
// FLIP CARDS
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    // Flip cards on click
    document.querySelectorAll('.service-flip-card').forEach(card => {
        card.addEventListener('click', function(e) {
            // Don't flip if clicking on back button or link
            if (e.target.closest('.flip-back-btn') || e.target.closest('a') || e.target.closest('.btn')) {
                return;
            }
            
            // Toggle flip
            this.classList.toggle('flipped');
        });
    });
    
    // Back buttons
    document.querySelectorAll('.flip-back-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const card = this.closest('.service-flip-card');
            card.classList.remove('flipped');
        });
    });
});

// ===========================
// CARD TILT EFFECT
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    // Skip tilt on touch devices
    if ('ontouchstart' in window) return;
    
    const cards = document.querySelectorAll('.service-flip-card');
    
    cards.forEach(card => {
        card.addEventListener('mousemove', function(e) {
    if (card.classList.contains('flipped')) return;
    
    const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateY = (centerX - x) / 10;

            card.style.transform = `perspective(500px) rotateY(${rotateY}deg)`;
        });
        
        card.addEventListener('mouseleave', function() {
            card.style.transform = 'perspective(500px) rotateY(0)';
        });
    });
});

// ===========================
// AUTO FLIP CARD FROM ANCHOR
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    const hash = window.location.hash;
    if (!hash) return;

    const target = document.getElementById(hash.substring(1));
    if (!target) return;

    const isCard = target.classList.contains('service-flip-card');

    // Флип-карточку показываем целиком, если она помещается под шапкой —
    // тогда ставим её по центру свободной области. Если не помещается
    // (на телефоне оборот выше экрана), центрировать нельзя: заголовок
    // карточки уедет под шапку. В этом случае ведём себя как с секцией —
    // верх под шапку.
    const destOf = () => {
        if (!isCard) return anchorOffsetTop(target);

        const header = document.querySelector('.navbar');
        const headerH = header ? header.getBoundingClientRect().height : 0;
        const r = target.getBoundingClientRect();
        const avail = window.innerHeight - headerH;

        if (r.height > avail - 24) return anchorOffsetTop(target);

        return Math.max(0, Math.round(
            r.top + window.scrollY - headerH - (avail - r.height) / 2));
    };

    // Приход по якорю с другой страницы. Через всю страницу человека не
    // гоним: мгновенно встаём в 260px от цели и проезжаем их плавно —
    // прибытие читается как движение, а не как рывок. Ждём при этом
    // полной загрузки: пока грузятся картинки, документ короче итогового
    // и прокрутка упирается в его текущий конец.
    const arrive = () => {
        window.scrollTo({ top: Math.max(0, destOf() - 260), behavior: 'instant' });
        if (document.readyState === 'complete') {
            glideTo(destOf, 520);
        } else {
            window.addEventListener('load', () => glideTo(destOf, 520), { once: true });
        }
    };

    setTimeout(() => {
        if (isCard) target.classList.add('flipped');
        arrive();
    }, 300);
});

// ===========================
// SCROLL REVEAL ANIMATION
// ===========================

document.addEventListener('DOMContentLoaded', function() {
    const revealElements = document.querySelectorAll('.scroll-reveal');
    if (!revealElements.length) return;

    // Следим за реальным пересечением, а не считаем координаты по таймеру.
    //
    // Раньше проверка шла один раз на DOMContentLoaded и дальше на каждый
    // scroll. Беда в первом вызове: картинки ещё не загружены, страница
    // короче итоговой, и заголовок следующей секции попадает в видимую
    // зону — ему сразу ставился .visible. На телефоне это выглядело так:
    // hero ещё грузится, а «Paslaugos» под ним уже проявлен, и когда до
    // него доскроллишь, появляться ему уже нечем.
    //
    // Наблюдатель пересчитывает пересечения сам, в том числе когда
    // страница выросла после загрузки картинок.
    if ('IntersectionObserver' in window) {
        // Ленты со свайпом: карточка, стоящая правее экрана, с точки зрения
        // наблюдателя невидима — и проявлялась бы по одной прямо под пальцем
        // во время свайпа. Поэтому у таких карточек появление общее: вошла
        // в кадр одна — показываем всю ленту.
        const stripOf = (el) => el.closest('.services-grid, .blog-preview-grid, .imonems-track');

        const io = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;

                const strip = stripOf(entry.target);
                const group = strip
                    ? strip.querySelectorAll('.scroll-reveal')
                    : [entry.target];

                group.forEach(el => {
                    el.classList.add('visible');
                    io.unobserve(el);        // появляется один раз
                });
            });
        }, {
            // Нижняя граница поднята на 150px: элемент проявляется, когда
            // вошёл в кадр заметной частью, а не краем.
            rootMargin: '0px 0px -150px 0px',
            threshold: 0
        });

        // Кто уже в первом экране, тот ждёт hero.
        //
        // На телефоне заголовок следующей секции виден краем сразу при
        // загрузке — наблюдатель честно сообщает «в кадре» и показывает его
        // в ту же секунду, поверх ещё едущего hero. Поэтому за такими
        // элементами начинаем следить не сразу: hero разворачивается
        // до 2.5s — последняя его кнопка стартует на 1.5s и едет
        // секунду. К 2.6s заголовок вступает следом за ним, а не
        // вперёд него. За всем, что ниже сгиба, следим с самого начала —
        // туда всё равно надо доскроллить.
        // Ждать есть смысл только там, где hero действительно едет. На
        // странице контактов его нет вовсе — содержимое начинается сразу под
        // шапкой, и эти 2.6s превращались в пустой экран: первый блок ждал
        // таймера, хотя ждать было нечего.
        const HERO_MS = document.querySelector('.hero') ? 2600 : 0;
        const early = [];

        revealElements.forEach(el => {
            if (el.getBoundingClientRect().top < window.innerHeight) early.push(el);
            else io.observe(el);
        });

        setTimeout(() => early.forEach(el => io.observe(el)), HERO_MS);

        // Страховка. Наблюдатель, как и requestAnimationFrame, молчит, пока
        // вкладка в фоне: страницу открыли в соседней вкладке, вернулись —
        // и первый экран пустой, пока не тронешь скролл. Поэтому сами
        // проходим по тому, что уже в кадре: один раз после полной загрузки
        // и дальше на скролл, пока не покажем всё.
        //
        // Важно, что после загрузки, а не на DOMContentLoaded: пока грузятся
        // картинки, страница короче итоговой, и в «видимую зону» попадает
        // заголовок следующей секции — он проявлялся раньше, чем дочитан hero.
        let left = revealElements.length;

        const sweep = () => {
            revealElements.forEach(el => {
                if (el.classList.contains('visible')) return;
                const r = el.getBoundingClientRect();
                if (r.top < window.innerHeight - 150 && r.bottom > 0) {
                    const strip = stripOf(el);
                    (strip ? strip.querySelectorAll('.scroll-reveal') : [el])
                        .forEach(x => {
                            if (x.classList.contains('visible')) return;
                            x.classList.add('visible');
                            io.unobserve(x);
                            left--;
                        });
                }
            });
            if (left <= 0) window.removeEventListener('scroll', sweep);
        };

        window.addEventListener('scroll', sweep, { passive: true });

        // Пауза даёт hero отыграть своё появление первым: его последний
        // элемент выходит на 1.5s. Заголовок следующей секции, если он
        // виден краем уже на первом экране, подтягивается за ним, а не
        // вперёд него.
        if (document.readyState === 'complete') setTimeout(sweep, HERO_MS);
        else window.addEventListener('load', () => setTimeout(sweep, HERO_MS), { once: true });

        return;
    }

    // Запасной путь для браузеров без наблюдателя.
    const revealOnScroll = () => {
        const windowHeight = window.innerHeight;
        revealElements.forEach(element => {
            if (element.getBoundingClientRect().top < windowHeight - 150) {
                element.classList.add('visible');
            }
        });
    };

    window.addEventListener('scroll', revealOnScroll);
    window.addEventListener('load', revealOnScroll);
    revealOnScroll();
});

// Contact Form Success Modal
document.addEventListener('DOMContentLoaded', function() {
    const form = document.querySelector('.contact-form-card form');
    const modal = document.getElementById('successModal');
    // Модалки нет на галерее, в блоге и на странице политики — читать её
    // содержимое до проверки нельзя, иначе обработчик падает на пустой ссылке.
    if (!form || !modal) return;

    const modalTitle = modal.querySelector('h3');
    const modalText = modal.querySelector('p');
    const closeBtn = document.querySelector('.contact-modal-close');

    if (form && modal) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const formData = new FormData(form);

            // Откуда человек пришёл — уезжает вместе с заявкой в письмо
            if (window.MafiaTracking) window.MafiaTracking.applyToFormData(formData);

            fetch(form.action, {
                method: 'POST',
                body: formData,
                headers: {
                    'Accept': 'application/json'
                }
            })
            .then(response => {
                if (response.ok) {
                    modalTitle.textContent = T.thanks;
                    modalText.textContent = T.messageSent;
                    // Обращение через форму — считаем как лид: и в GA, и в Meta
                    if (window.MafiaTracking) {
                        window.MafiaTracking.lead({ content_name: 'contact_form' });
                    }
                    modal.classList.add('show');
                    form.reset();
                } else {
                    modalTitle.textContent = T.error;
                    modalText.textContent = T.tryAgain;
                    modal.classList.add('show');
                }
            })
            .catch(error => {
                modalTitle.textContent = T.error;
                modalText.textContent = T.tryAgain;
                modal.classList.add('show');
            });
        });
        
        // Close modal
        closeBtn.addEventListener('click', function() {
            modal.classList.remove('show');
        });
        
        window.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.remove('show');
            }
        });
    }
});

// Close success modal on outside click
window.addEventListener('click', function(e) {
    const modal = document.getElementById('successModal');
    if (e.target === modal) {
        modal.classList.remove('show');
    }
});

// ===========================
// ЯКОРНАЯ СТРОКА СТРАНИЦЫ
// ===========================
// Строка разделов липнет под шапкой. Высота шапки разная на телефоне
// и на десктопе, поэтому держим её в CSS-переменной, а не числом в стилях:
// иначе строка либо налезает на шапку, либо висит под ней с зазором.

(function () {
    const nav = document.querySelector('.page-anchors');
    if (!nav) return;

    const header = document.querySelector('.navbar');

    function setHeaderHeight() {
        const h = header ? Math.round(header.getBoundingClientRect().height) : 0;
        document.documentElement.style.setProperty('--header-h', h + 'px');
    }

    setHeaderHeight();
    window.addEventListener('resize', setHeaderHeight);
    window.addEventListener('load', setHeaderHeight);

    // Подсветка раздела, который сейчас на экране.
    const links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    const sections = new Map();

    links.forEach(function (link) {
        const target = document.querySelector(link.getAttribute('href'));
        if (target) sections.set(target, link);
    });

    if (!sections.size || !('IntersectionObserver' in window)) return;

    // Полоса наблюдения — середина экрана: раздел считается текущим,
    // когда дошёл до неё, а не когда только показался снизу.
    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            links.forEach(function (link) { link.classList.remove('current'); });
            const link = sections.get(entry.target);
            if (link) link.classList.add('current');
        });
    }, { rootMargin: '-45% 0px -50% 0px' });

    sections.forEach(function (link, section) { observer.observe(section); });
})();

// ===========================
// СЧЁТЧИК ЧИСЕЛ
// ===========================
// Числа в разделе «Kiek trunka» отсчитываются от нуля, когда доезжают
// до экрана. Считаем не текстом, а числом: у «~3» префикс живёт в
// data-prefix, иначе он пересчитывался бы вместе со значением.

(function () {
    const counters = document.querySelectorAll('.fact-count');
    if (!counters.length) return;

    // Уважаем системную настройку: кому анимации мешают, тот видит готовое число
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !('IntersectionObserver' in window)) return;

    function run(el) {
        const target = parseInt(el.getAttribute('data-count'), 10);
        const prefix = el.getAttribute('data-prefix') || '';
        if (!target) return;

        const duration = 900;
        const start = performance.now();

        const step = (now) => {
            const p = Math.min(1, (now - start) / duration);
            // ease-out-cubic: цифры разгоняются сразу, тормозят у цели
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = prefix + Math.round(target * eased);
            if (p < 1) requestAnimationFrame(step);
            else el.textContent = prefix + target;
        };

        el.textContent = prefix + '0';
        requestAnimationFrame(step);
    }

    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            run(entry.target);
            observer.unobserve(entry.target);
        });
    }, { rootMargin: '0px 0px -20% 0px' });

    counters.forEach(function (el) { observer.observe(el); });
})();

// ===========================
// ЛЕНТЫ С ПЕРЕЛИСТЫВАНИЕМ
// ===========================
// Пункт занимает ширину целиком: следующий приходит по стрелке или свайпу,
// по одному. Полоса под лентой показывает, где мы внутри неё.

(function () {
    document.querySelectorAll('.strip').forEach(function (strip) {
        const track = strip.querySelector('.strip-track');
        const controls = strip.querySelector('.strip-controls');
        if (!track || !controls) return;

        const bar = controls.querySelector('.strip-progress span');
        const prev = controls.querySelector('.strip-prev');
        const next = controls.querySelector('.strip-next');
        const items = track.children;
        if (!items.length) return;

        // Точки для телефона: на десктопе они скрыты стилями, но собираем
        // их всегда — так не нужно ловить смену ширины окна.
        const dots = document.createElement('div');
        dots.className = 'strip-dots';
        for (let i = 0; i < items.length; i++) {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'strip-dot' + (i === 0 ? ' is-on' : '');
            dot.setAttribute('aria-label', (i + 1) + ' iš ' + items.length);
            dot.addEventListener('click', function () {
                track.scrollTo({ left: items[i].offsetLeft - track.offsetLeft, behavior: 'smooth' });
            });
            dots.appendChild(dot);
        }
        controls.insertBefore(dots, controls.firstChild);

        function step() {
            return items[0].getBoundingClientRect().width;
        }

        // При «уменьшить движение» слайды остаются в полную силу
        const fadeOff = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function update() {
            const max = track.scrollWidth - track.clientWidth;
            const visible = track.clientWidth / track.scrollWidth;
            const passed = max > 0 ? track.scrollLeft / max : 0;

            bar.style.width = (visible * 100) + '%';
            bar.style.transform = 'translateX(' + (passed * (100 / visible - 100)) + '%)';

            // Крайняя стрелка гаснет: конец списка должен чувствоваться,
            // иначе человек листает по кругу и теряет место
            prev.disabled = track.scrollLeft < 4;
            next.disabled = track.scrollLeft > max - 4;

            // Активная точка — та, чей пункт ближе всего к левому краю
            const step = items[0].getBoundingClientRect().width;
            const index = step ? Math.round(track.scrollLeft / step) : 0;
            dots.childNodes.forEach(function (dot, i) {
                dot.classList.toggle('is-on', i === Math.min(index, items.length - 1));
            });

            // Уходящий слайд гаснет, приходящий проявляется. Пункт занимает
            // ширину целиком, поэтому во время свайпа на экране всегда два, и
            // текст одного читался поверх другого. Прозрачность считаем от
            // смещения, а не переключаем классом: иначе на середине жеста
            // был бы щелчок. Свой transition не нужен — значение ставится
            // каждый кадр прокрутки.
            // Гасить можно только там, где пункт занимает ленту целиком и
            // её действительно листают. У ведущих на десктопе обе панели
            // стоят рядом и лента не прокручивается: смещение второй панели
            // равнялось её ширине, и она гасла до 0.1 — Александр оказался
            // на белом фоне. То же было бы с плитками статей в ряд.
            const scrollable = track.scrollWidth - track.clientWidth > 4;
            const oneAtATime = step >= track.clientWidth - 4;
            for (let i = 0; i < items.length; i++) {
                if (fadeOff || !step || !scrollable || !oneAtATime) {
                    items[i].style.opacity = '';
                    continue;
                }
                const shift = Math.abs(
                    items[i].offsetLeft - items[0].offsetLeft - track.scrollLeft
                ) / step;
                items[i].style.opacity = Math.max(0.1, 1 - shift * 1.7);
            }
        }

        prev.addEventListener('click', function () {
            track.scrollBy({ left: -step(), behavior: 'smooth' });
        });

        next.addEventListener('click', function () {
            track.scrollBy({ left: step(), behavior: 'smooth' });
        });

        update();
        track.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        window.addEventListener('load', update);
    });
})();

// ===========================
// ВИДЕО В РАЗДЕЛЕ «KUR VYKSTA»
// ===========================
// preload="metadata": браузер тянет только заголовок и показывает кадр
// с #t=0.5. Само видео (3,5 МБ) грузится по нажатию.
//
// Контейнер — .place-media. Раньше здесь искался .place-video: класс
// переименовали, когда переразбирали блок, и кнопка молча перестала
// работать — обработчик не навешивался вообще.

(function () {
    const wrap = document.querySelector('.place-media');
    if (!wrap) return;

    const video = wrap.querySelector('video');
    const button = wrap.querySelector('.place-video-btn');
    if (!video || !button) return;

    button.addEventListener('click', function () {
        wrap.classList.add('playing');
        video.setAttribute('controls', '');
        // Кадр в покое немой, но нажатие — это жест пользователя, звук
        // после него разрешён.
        video.muted = false;
        const started = video.play();
        if (started && started.catch) started.catch(function () {});
    });

    // Остановили — контролы уходят вместе с паузой: на телефоне они
    // перекрывают кадр, а снизу их подрезает карточка текста.
    video.addEventListener('pause', function () {
        wrap.classList.remove('playing');
        video.removeAttribute('controls');
    });
})();

// ===========================
// ПОЛЗУНКИ РАССТОЯНИЯ И ДЕКОРА
// ===========================
// Расстояние: километр к евро. Декор: потолок зависит от числа столов —
// один стол до 800 €, два до 1600 €, поэтому при переключении меняется
// и максимум ползунка, и текущее значение (доля сохраняется).

(function () {
    // У input[type=range] нет способа закрасить пройденную часть, одинакового
    // во всех браузерах, поэтому двигаем фоновый градиент.
    function paint(el) {
        const min = parseFloat(el.min);
        const max = parseFloat(el.max);
        const share = ((parseFloat(el.value) - min) / (max - min)) * 100;
        el.style.backgroundSize = share + '% 100%';
    }

    const distance = document.getElementById('distanceSlider');
    if (distance) {
        const km = document.getElementById('distanceKm');
        const fee = document.getElementById('distanceFee');

        const update = function () {
            km.textContent = distance.value;
            fee.textContent = distance.value;
            paint(distance);
        };

        update();
        distance.addEventListener('input', update);
    }

    const decor = document.getElementById('decorSlider');
    if (!decor) return;

    const fee = document.getElementById('decorFee');
    const note = document.getElementById('decorNote');
    // Только кнопки своей капсулы: querySelectorAll по всей странице
    // цеплял и переключатели в карточках услуг, и в блоке цифр, из-за чего
    // индекс кнопки не совпадал и цена ступени не удваивалась.
    const buttons = decor.closest('.dial').querySelectorAll('.dial-toggle-btn');

    // Четыре ступени, одинаковые и здесь, и в калькуляторе. Ползунок ходит
    // по номеру ступени, а не по сумме: тогда при переключении столов
    // выбранный уровень остаётся тем же, меняется только цена.
    // Язык берётся из <html lang>: у копий /ru/ и /en/ свои подписи ступеней.
    const DECOR_TEXT = {
        lt: [
            'Žvakės ir gėlių kompozicija',
            'Platesnė kompozicija, daugiau žvakių',
            'Dekoras, smulkūs akcentai ir įėjimo zona',
            'Konceptualus visos erdvės dekoravimas su apšvietimu'
        ],
        ru: [
            'Свечи и цветочная композиция',
            'Композиция шире, больше свечей',
            'Декор, мелкие акценты и зона входа',
            'Концептуальное оформление всего пространства с подсветкой'
        ],
        en: [
            'Candles and a flower arrangement',
            'A wider arrangement, more candles',
            'Decor, small accents and the entrance area',
            'A concept design for the whole space, with lighting'
        ]
    };
    const DECOR_LEVELS = DECOR_TEXT[PAGE_LANG] || DECOR_TEXT.lt;

    // Стол стоит 200 € за ступень, два стола — 400 €
    let stepPrice = 200;

    function update() {
        const level = parseInt(decor.value, 10);
        fee.textContent = level * stepPrice;
        note.textContent = DECOR_LEVELS[level - 1];
        paint(decor);
    }

    buttons.forEach(function (button, index) {
        button.addEventListener('click', function () {
            buttons.forEach(function (b) { b.classList.remove('is-on'); });
            button.classList.add('is-on');
            button.parentElement.classList.toggle('is-second', index === 1);
            stepPrice = index === 1 ? 400 : 200;
            update();
        });
    });

    update();
    decor.addEventListener('input', update);
})();

// ===========================
// ПОЛОСА ЧТЕНИЯ
// ===========================
// Тонкая линия по кромке строки разделов показывает, сколько страницы
// пройдено. Считаем от низа экрана, а не от верха: иначе полоса не
// доходит до конца, когда упираешься в подвал.

(function () {
    const bar = document.querySelector('.page-anchors-progress');
    if (!bar) return;

    let ticking = false;

    function update() {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const share = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        bar.style.width = (share * 100) + '%';
        ticking = false;
    }

    // Кадр на прокрутку, а не пересчёт на каждое событие
    window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener('resize', update);
    update();
})();

// ===========================
// КАПСУЛА УЧАСТНИКОВ
// ===========================
// Тот же переключатель столов, что у декора, но здесь он меняет не цену,
// а число гостей: один стол это 8-30 человек за вечер, два — 30-60.

(function () {
    const toggle = document.querySelector('.fact-toggle');
    const number = document.getElementById('guestsNum');
    if (!toggle || !number) return;

    const buttons = toggle.querySelectorAll('.dial-toggle-btn');

    buttons.forEach(function (button, index) {
        button.addEventListener('click', function () {
            buttons.forEach(function (b) { b.classList.remove('is-on'); });
            button.classList.add('is-on');
            toggle.classList.toggle('is-second', index === 1);
            number.textContent = button.getAttribute('data-guests');
        });
    });
})();

// ===========================
// ОТЗЫВ ПОД ЛЕНТОЙ ЦИФР
// ===========================
// Внутри ленты отзыв растягивал все слайды по своей высоте, поэтому он
// живёт под ней и проявляется, когда долистали до последнего факта.

(function () {
    const track = document.querySelector('.facts-track');
    const review = document.getElementById('factsReview');
    if (!track || !review) return;

    function update() {
        const max = track.scrollWidth - track.clientWidth;
        const atEnd = max <= 0 || track.scrollLeft > max - 8;
        review.classList.toggle('is-open', atEnd);
    }

    update();
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
})();

// ===========================
// СТОЛЫ В КАРТОЧКАХ УСЛУГ
// ===========================
// На обороте карточки выбирается один стол или два: меняются цена,
// вместимость и состав услуг. Данные лежат на самих кнопках, чтобы
// цифры правились в разметке, а не в скрипте.

(function () {
    document.querySelectorAll('.service-flip-card .flip-tables').forEach(function (toggle) {
        const card = toggle.closest('.service-flip-card');
        const back = toggle.closest('.service-flip-back');
        const price = back.querySelector('.flip-price');
        const capacity = back.querySelector('.flip-capacity');
        const buttons = toggle.querySelectorAll('.dial-toggle-btn');

        buttons.forEach(function (button, index) {
            button.addEventListener('click', function (event) {
                // Карточка переворачивается по клику на себя — этот клик
                // до неё доходить не должен, иначе выбор закрывает оборот
                event.stopPropagation();

                buttons.forEach(function (b) { b.classList.remove('is-on'); });
                button.classList.add('is-on');
                toggle.classList.toggle('is-second', index === 1);
                card.classList.toggle('is-two', index === 1);

                if (price) price.textContent = button.getAttribute('data-price');
                if (capacity) capacity.textContent = button.getAttribute('data-capacity');
            });
        });
    });
})();


// ===========================
// ВЫСОТА ОПИСАНИЙ ВЕДУЩИХ
// ===========================
// На десктопе описание выезжает снизу кадра, а подпись поднимается ему
// навстречу. Описания у ведущих разной длины, поэтому общий сдвиг не
// годится: у короткого оставался провал до низа, у длинного текст лез
// под звание. Меряем каждое и отдаём высоту в --host-text-h.

(function () {
    const panels = document.querySelectorAll('.host-panel');
    if (!panels.length) return;

    function measure() {
        // На телефоне и планшете описание лежит под фото обычным потоком —
        // там переменная не нужна, и мерить нечего.
        if (window.innerWidth < 1025) {
            panels.forEach(function (panel) {
                panel.style.removeProperty('--host-text-h');
                const text = panel.querySelector('.host-panel-text');
                if (text) text.style.removeProperty('width');
            });
            return;
        }

        // Под курсором панель получает flex: 2, соседние — flex: 0.75.
        // Значит итоговая ширина раскрытой панели известна заранее, и
        // описание надо мерить по ней, а не по нынешней узкой.
        const wrap = panels[0].parentElement;
        const gap = parseFloat(getComputedStyle(wrap).columnGap) || 0;
        const count = panels.length;
        const open = (wrap.clientWidth - gap * (count - 1)) * 2 / (2 + 0.75 * (count - 1));
        if (!(open > 0)) return;

        panels.forEach(function (panel) {
            const text = panel.querySelector('.host-panel-text');
            if (!text) return;
            // Ширину держим постоянной: при box-sizing: border-box это
            // ровно ширина раскрытой панели вместе с паддингами. Пока
            // панель узкая, описание всё равно скрыто (height: 0).
            text.style.width = open + 'px';
            // Высота считается при height: 0 — scrollHeight отдаёт
            // содержимое вместе с нижним паддингом.
            const h = text.scrollHeight;
            if (h > 0) panel.style.setProperty('--host-text-h', h + 'px');
        });
    }

    window.addEventListener('load', measure);
    document.addEventListener('DOMContentLoaded', measure);

    let timer = null;
    window.addEventListener('resize', function () {
        clearTimeout(timer);
        timer = setTimeout(measure, 150);
    });
})();


// ===========================
// Копирование адреса почты
// ===========================
//
// Иконка-конверт вместо mailto: открывает копирование. Ссылка mailto полезна
// только тому, у кого настроен почтовый клиент; у остальных клик открывает
// пустое окно Outlook или не делает ничего — адрес при этом остаётся
// недоступным, потому что в иконке его не выделить. Поэтому клик по конверту
// кладёт адрес в буфер, а mailto остаётся запасным путём при отказе буфера.
//
// Текстовая ссылка с самим адресом (Bendras el. paštas на контактах) работает
// как обычный mailto: там адрес виден и выделяется мышью.
document.addEventListener('DOMContentLoaded', function() {
    const SAID = {
        lt: 'Nukopijuota',
        ru: 'Скопировано',
        en: 'Copied'
    };
    const said = SAID[(document.documentElement.lang || 'lt').slice(0, 2)] || SAID.lt;

    // Буфер через Clipboard API, а при отказе — через скрытое поле.
    // Clipboard API недоступен на file:// и в старых браузерах, а страницу
    // открывают и с диска.
    const toClipboard = (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise((resolve, reject) => {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-1000px';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, text.length);   // iOS не выделяет по select()
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            ta.remove();
            ok ? resolve() : reject();
        });
    };

    // Подсказка висит на fixed: иконка почты стоит и в подвале, и внутри
    // .contact-line, у которых свои контексты наложения — абсолютная
    // подсказка обрезалась бы родителем.
    let current = null;

    const showToast = (el, text) => {
        if (current) current.remove();

        const tip = document.createElement('div');
        tip.className = 'copy-toast';
        tip.textContent = text;
        tip.setAttribute('role', 'status');
        document.body.appendChild(tip);
        current = tip;

        const r = el.getBoundingClientRect();
        tip.style.left = (r.left + r.width / 2) + 'px';
        tip.style.top = r.top + 'px';

        requestAnimationFrame(() => tip.classList.add('visible'));

        setTimeout(() => {
            tip.classList.remove('visible');
            setTimeout(() => { tip.remove(); if (current === tip) current = null; }, 300);
        }, 1600);
    };

    document.addEventListener('click', function(e) {
        const link = e.target.closest('a[href^="mailto:"]');
        if (!link || !link.querySelector('svg')) return;   // только иконки

        const addr = link.getAttribute('href').replace(/^mailto:/i, '').split('?')[0];
        if (!addr) return;

        e.preventDefault();

        toClipboard(addr)
            .then(() => showToast(link, said))
            // буфер не дался — отдаём клик почтовому клиенту, как было
            .catch(() => { window.location.href = link.getAttribute('href'); });
    });
});


// ===========================
// Столы и цифры
// ===========================
//
// Вместимость и длительность зависят от числа столов, и две строки подряд
// («с одним столом так, с двумя этак») читались бы как условие в договоре.
// Переключатель показывает сразу тот случай, который человеку нужен.
// По умолчанию два стола: корпоративу чаще нужен больший формат.

(function () {
    const facts = document.querySelector('.imonems-panel');
    if (!facts) return;

    const buttons = facts.querySelectorAll('.imonems-toggle-btn');
    const guests = facts.querySelector('[data-fact="guests"]');
    const hours = facts.querySelector('[data-fact="hours"]');
    if (!buttons.length || !guests || !hours) return;

    const VALUES = {
        '1': { guests: '8–30', hours: '3' },
        '2': { guests: '20–60', hours: '3–4' }
    };

    function swap(el, text) {
        if (el.textContent === text) return;
        el.classList.add('is-swapping');
        setTimeout(function () {
            el.textContent = text;
            el.classList.remove('is-swapping');
        }, 200);
    }

    buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            const v = VALUES[btn.dataset.tables];
            if (!v) return;

            buttons.forEach(function (b) { b.classList.toggle('is-on', b === btn); });
            swap(guests, v.guests);
            swap(hours, v.hours);
        });
    });
})();

// ===========================
// ПОДМЕНЮ «PASLAUGOS»
// ===========================
// На телефоне тап по «Paslaugos» раскрывает подпункты, а не уводит на страницу.
// Перехват в фазе захвата на .nav-menu: иначе обработчик выше закрыл бы оверлей
// по клику на ссылку. На десктопе пункт — обычная ссылка, список по наведению.
document.addEventListener('DOMContentLoaded', function () {
    var sub = document.querySelector('.nav-sub');
    var menu = document.querySelector('.nav-menu');
    if (!sub || !menu) return;
    var tg = sub.querySelector('.nav-sub-toggle');
    var burger = document.querySelector('.mobile-menu-toggle');
    var mq = window.matchMedia('(max-width: 1024.98px)');
    menu.addEventListener('click', function (e) {
        if (!mq.matches || !e.target.closest('.nav-sub-toggle')) return;
        e.preventDefault();
        e.stopPropagation();
        var open = sub.classList.toggle('open');
        tg.setAttribute('aria-expanded', open ? 'true' : 'false');
    }, true);
    if (burger) burger.addEventListener('click', function () {
        sub.classList.remove('open');
        tg.setAttribute('aria-expanded', 'false');
    });
});

// Ссылка вида «paslaugos.html#vedejai», когда мы уже на paslaugos.html:
// браузер прыгнул бы рывком (и scroll-behavior его ломает) — едем своей анимацией.
document.addEventListener('DOMContentLoaded', function () {
    var here = location.pathname.replace(/.html$/, '');
    document.querySelectorAll('a[href*="#"]:not([href^="#"])').forEach(function (link) {
        link.addEventListener('click', function (e) {
            var url;
            try { url = new URL(link.href); } catch (err) { return; }
            if (url.origin !== location.origin || !url.hash) return;
            if (url.pathname.replace(/.html$/, '') !== here) return;
            var target = document.getElementById(url.hash.slice(1));
            if (!target) return;
            e.preventDefault();
            history.replaceState(null, '', url.hash);
            glideTo(function () { return anchorOffsetTop(target); }, 620);
        });
    });
});

// Новость о ценах под «Paslaugos ir kainos» (paslaugos.html, разметка .price-note).
// Появление при попадании на экран: точка → плашка растёт → текст → стрелка.
// Наблюдатель плюс ручная проверка на скролле: в фоновой вкладке наблюдатель молчит.
(function () {
    var box = document.querySelector('.price-note');
    if (!box) return;
    var btn = box.querySelector('.price-note-btn');
    box.classList.add('is-pre');                      // в разметке его нет: без JS плашка видна сразу

    function show() { box.classList.remove('is-pre', 'is-run'); box.classList.add('is-live'); btn.style.width = ''; }
    function play() {
        var w = btn.style.width;                     // полная ширина — по содержимому
        box.classList.remove('is-pre'); btn.style.width = 'auto';
        var full = btn.getBoundingClientRect().width;
        box.classList.add('is-pre'); btn.style.width = w;
        btn.getBoundingClientRect();                 // зафиксировать стартовый кадр
        box.classList.add('is-run');
        setTimeout(function () { box.classList.remove('is-pre'); btn.style.width = full + 'px'; }, 30);
        setTimeout(show, 1200);
    }

    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
        show();
    } else {
        var done = false, io;
        var go = function () { if (done) return; done = true; io.disconnect(); removeEventListener('scroll', chk); setTimeout(play, 80); };
        var chk = function () { var r = box.getBoundingClientRect(); if (r.top < innerHeight * .9 && r.bottom > 0) go(); };
        io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) go(); }, { threshold: .5 });
        io.observe(box);
        addEventListener('scroll', chk, { passive: true });
        if (document.readyState === 'complete') chk(); else addEventListener('load', chk);
    }

    btn.addEventListener('click', function () {
        if (box.classList.contains('is-pre') || box.classList.contains('is-run')) return;
        btn.setAttribute('aria-expanded', box.classList.toggle('is-open'));
    });
})();

/* Новогодние шары в шапке: только с 18 декабря по 10 января. Стили — в конце styles.css.
   Десктоп — в пустом месте между «Mafia Online» и глобусом, телефон и планшет — между логотипом и глобусом. */
(function () {
    var d = new Date(), m = d.getMonth(), day = d.getDate();
    if (!((m === 11 && day >= 18) || (m === 0 && day <= 10))) return;
    var nav = document.querySelector('.navbar'), logo = nav && nav.querySelector('.logo');
    if (!logo) return;
    var NS = 'http://www.w3.org/2000/svg';
    function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
    var svg = el('svg', { 'class': 'xmas-balls', 'aria-hidden': 'true' });
    var defs = el('defs', {}, svg), gr = el('radialGradient', { id: 'xmasBall', cx: '.35', cy: '.32', r: '.75' }, defs);
    el('stop', { offset: '0', 'stop-color': '#a3324a' }, gr);
    el('stop', { offset: '.55', 'stop-color': '#6e1528' }, gr);
    el('stop', { offset: '1', 'stop-color': '#3a0812' }, gr);
    nav.insertBefore(svg, nav.firstChild);
    var mq = window.matchMedia('(max-width: 1024.98px)');

    function draw() {
        Array.prototype.slice.call(svg.querySelectorAll('.xmas-ball')).forEach(function (g) { svg.removeChild(g); });
        var mob = mq.matches, nb = nav.getBoundingClientRect(), sw = nav.querySelector('.language-switcher');
        var left = mob ? logo : nav.querySelector('.nav-menu > li:last-child');
        if (!left || !sw) return;
        var lr = left.getBoundingClientRect().right - nb.left, right = mob ? sw : (sw.querySelector('.lang-trigger') || sw);
        var rl = right.getBoundingClientRect().left - nb.left;
        var c = (lr + rl) / 2, sp = mob ? 22 : 30;
        var xs = [c - sp, c, c + sp], ls = mob ? [10, 26, 4] : [22, 48, 8], rs = mob ? [7, 9, 6] : [10, 13, 9];
        if (rl - lr < sp * 2 + rs[1] * 4) return;               // тесно — без шаров
        xs.forEach(function (x, i) {
            var s = ls[i], r = rs[i], y = -1;
            var g = el('g', { 'class': 'xmas-ball', style: 'transform-origin:' + x + 'px ' + y + 'px' }, svg);
            el('line', { x1: x, y1: y, x2: x, y2: y + s, stroke: '#b9a26a', 'stroke-width': .8 }, g);
            el('rect', { x: x - r * .28, y: y + s - 1, width: r * .56, height: r * .36, rx: 1, fill: '#c9a84c' }, g);
            el('circle', { cx: x, cy: y + s + r * 1.3, r: r, fill: 'url(#xmasBall)' }, g);
            el('ellipse', { cx: x - r * .35, cy: y + s + r * .9, rx: r * .22, ry: r * .13, fill: '#fff', opacity: .45,
                transform: 'rotate(-35 ' + (x - r * .35) + ' ' + (y + s + r * .9) + ')' }, g);
        });
    }
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(draw, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    window.addEventListener('load', draw);
    draw();
})();
