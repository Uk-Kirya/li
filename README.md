# Los—IT — сайт (FastAPI + Jinja2)

## Запуск

Нужны: [uv](https://docs.astral.sh/uv/) (локально) или Docker (на сервере).

### 1. Настройки — файл `.env`

```bash
cp env.example .env
```
В `.env` лежат SMTP для отправки заявок и секретный ключ reCAPTCHA (`RECAPTCHA_SECRET_KEY` — тот же, что на текущем сайте).
Пока ключа нет, форма не отправляется. `.env` в git не попадает.

### 2. Локально (uv)

```bash
uv sync                                   # зависимости из pyproject.toml / uv.lock
uv run uvicorn main:app --reload          # → http://127.0.0.1:8000
```
Новая зависимость: `uv add <пакет>` — обновит `pyproject.toml` и `uv.lock`.

### 3. На сервере (Docker)

```bash
docker compose up -d --build              # → http://<сервер>:8007
docker compose logs -f                    # логи
docker compose restart                    # после правок .env
```
`Dockerfile` ставит зависимости через `uv sync`, `entrypoint.sh` запускает `uv run uvicorn` на порту 8000 внутри контейнера, наружу — 8007 (`docker-compose.yml`).
Папка проекта смонтирована в контейнер (`.:/app`), поэтому `.env`, `data/*.json` и шаблоны подхватываются без пересборки.
Пересборка (`--build`) нужна, только если менялись зависимости.

## Структура

```
li/
├── main.py                 роуты страниц + POST /api/lead (заявки: каптча → письмо)
├── pyproject.toml, uv.lock зависимости (uv)
├── Dockerfile, docker-compose.yml, entrypoint.sh  запуск на сервере
├── env.example             образец .env (SMTP, reCAPTCHA)
├── requirements.txt        те же зависимости для pip — на всякий случай
├── data/                   контент, который часто меняется (правки видны без перезапуска)
│   ├── site.json           телефон, почта, соцсети, адрес, режим работы, ссылка на LosPlatform
│   ├── program.json        программа: треки → модули → уроки
│   ├── gallery.json        фото и видео галереи
│   └── reviews.json        видео-отзывы
├── templates/
│   ├── layouts/
│   │   ├── base.html       каркас всех страниц: <head>, шапка, подвал, скрипты
│   │   └── doc.html        каркас текстовых страниц (оглавление строится само)
│   ├── partials/           шапка, подвал, соцсети, модалка/лайтбокс/cookie/кнопка звонка,
│   │                       counters.html — Яндекс.Метрика и reCAPTCHA
│   ├── macros/
│   │   ├── ui.html         кнопка, заголовок секции, элемент галереи, иконки, иллюстрации
│   │   └── forms.html      форма заявки (с выбором офлайн/онлайн)
│   ├── sections/
│   │   ├── home/           15 секций главной — по файлу на блок
│   │   ├── cta.html        блок «Записаться» с формой — переиспользуемый
│   │   └── page_hero.html  шапка внутренней страницы
│   └── pages/
│       ├── index.html      главная = список include секций
│       ├── programm.html, gallery.html, 404.html
│       └── legal/          policy.html, cookies.html, about.html
├── static/                 css, js, шрифты, картинки
└── static/img/hero-kid-*.webp  фото ученика для первого экрана
```

## Частые задачи

**Поменять телефон, адрес, соцсети** → `data/site.json`. Подставится везде.

**Ссылка «Войти в платформу»** → впиши адрес в `platform_url` в `data/site.json`, и в блоке LosPlatform появится кнопка.

**Добавить фото или видео** → новая строка в `data/gallery.json`:
```json
{"type": "photo", "src": "/static/img/photos/5.webp", "alt": "Защита проекта"}
{"type": "video", "src": "/static/videos/3.mp4", "poster": "/static/img/photos/3-poster.webp", "alt": "Урок Scratch"}
```
На главной показываются первые 4, на `/gallery` — все.

**Добавить отзыв** → `data/reviews.json`.

**Изменить программу** → `data/program.json`. Урок со словом «Кибербезопасность» подсвечивается сам, урок со словом «Защита» выделяется как финальный.

**Переставить или убрать блок на главной** → `templates/pages/index.html`: одна строка `include` = одна секция.

**Вставить блок на другую страницу** → `{% include "sections/home/faq.html" %}` в нужном месте. Блок с формой:
```jinja
{% set cta_title = 'Записаться<br>на <span>курс</span>' %}
{% set cta_text = "Перезвоним в течение дня." %}
{% include "sections/cta.html" %}
```

**Кнопка записи в любом месте:**
```jinja
{% import "macros/ui.html" as ui %}
{{ ui.button("Записаться", modal="trial", variant="lime") }}
{{ ui.button("Записаться онлайн", modal="trial", extra='data-format="online"') }}
{{ ui.button("Программа", href="/programm", variant="ghost") }}
```
`modal` открывает форму с выбранным тарифом (`trial` | `group` | `individual`), `data-format` выбирает в форме офлайн или онлайн.

**Новая текстовая страница** → скопируй `pages/legal/about.html`, поменяй блоки и добавь роут в `main.py`.

## Заявки

Как отправляется форма:
1. Браузер получает токен **reCAPTCHA v3** (невидимая, действие `submit`) и кладёт его в скрытое поле `g_recaptcha_response`.
   Если каптча не загрузилась или не выдала токен — форма не отправляется, пользователь видит сообщение и номер телефона.
2. `POST /api/lead` (JSON). Сервер проверяет токен у Google (`RECAPTCHA_SECRET_KEY`, балл ≥ `RECAPTCHA_MIN_SCORE`).
   Нет токена, неверный токен, низкий балл → ответ `400 {"error": "captcha"}`, заявка не принимается.
3. Заявка дописывается в `leads.jsonl` (страховочная копия) и уходит письмом на `LEAD_EMAIL_TO` (info@los-it.ru).
   Если SMTP недоступен — ответ `502 {"error": "mail"}`, но заявка останется в `leads.jsonl`.

| поле   | значения                                   |
|--------|--------------------------------------------|
| name   | имя                                        |
| phone  | `+7 (928) 449-30-40`                       |
| format | `offline` \| `online`                      |
| age    | `7-12` \| `13-16` \| `17+` \| `unknown`    |
| plan   | `trial` \| `group` \| `individual`         |
| page   | страница, с которой отправили              |
| g_recaptcha_response | токен reCAPTCHA v3           |

## Яндекс.Метрика и reCAPTCHA

Теги перенесены с текущего сайта как есть — `templates/partials/counters.html` (подключается в `<head>`).
Счётчик 112836807. Цели: `lead` — отправка формы, `call` — клик по кнопке звонка (создай их в Метрике как JavaScript-события, если нужны).

## Кнопка звонка

Справа внизу на всех страницах (`partials/overlays.html`), номер — из `data/site.json` (`phone`, `phone_href`).

## Фото и видео

**Первый экран:** фото ученика с роботом на прозрачном фоне — `static/img/hero-kid-1200.webp` (компьютер) и `hero-kid-720.webp` (телефон). Чтобы заменить, положи новые файлы с теми же именами (PNG без фона → WebP). Подпись (alt) и тексты плавающих карточек — в `templates/sections/home/hero.html`.

**Галерея и отзывы:** Положи их из текущего сайта в `static/img/photos/` (1.webp, 2.webp, video_1.webp, video_2.webp) и `static/videos/` (video_1.mp4, video_2.mp4). Пути в `gallery.json` и `reviews.json` уже такие.

## Стили и скрипты

- `static/css/main.css`. Цвета, шрифты, радиусы — переменные в начале файла.
- Против обрезания текста: крупные цифры масштабируются от ширины своей карточки (container queries, `cqi`), длинные слова в заголовках переносятся по слогам с дефисом (`main.js` → `hyphenate`), цена и ₽ никогда не разрываются.
- `static/js/main.js` — курсор, анимации, табы, формы, галерея, тренажёр паролей.
- 3D-сцена с первого экрана убрана (тормозила на телефонах). Файлы `static/js/hero3d.js` и `src/hero3d.js` больше нигде не подключаются — их можно удалить.
