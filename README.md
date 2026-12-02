# Los—IT — сайт (FastAPI + Jinja2)

## Запуск

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```
→ http://127.0.0.1:8000

## Структура

```
li/
├── main.py                 роуты страниц + POST /api/lead (заявки)
├── requirements.txt
├── data/                   контент, который часто меняется (правки видны без перезапуска)
│   ├── site.json           телефон, почта, соцсети, адрес, режим работы, ссылка на LosPlatform
│   ├── program.json        программа: треки → модули → уроки
│   ├── gallery.json        фото и видео галереи
│   └── reviews.json        видео-отзывы
├── templates/
│   ├── layouts/
│   │   ├── base.html       каркас всех страниц: <head>, шапка, подвал, скрипты
│   │   └── doc.html        каркас текстовых страниц (оглавление строится само)
│   ├── partials/           шапка, подвал, соцсети, модалка/лайтбокс/cookie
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
└── src/hero3d.js           исходник 3D-сцены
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

Форма отправляет `POST /api/lead` (JSON):

| поле   | значения                                   |
|--------|--------------------------------------------|
| name   | имя                                        |
| phone  | `+7 (928) 449-30-40`                       |
| format | `offline` \| `online`                      |
| age    | `7-12` \| `13-16` \| `17+` \| `unknown`    |
| plan   | `trial` \| `group` \| `individual`         |
| page   | страница, с которой отправили              |

Сейчас заявки пишутся в `leads.jsonl`. Отправку в Telegram, на почту или в CRM допиши в `create_lead()` в `main.py`.

## Фото и видео

Положи их из текущего сайта в `static/img/photos/` (1.webp, 2.webp, video_1.webp, video_2.webp) и `static/videos/` (video_1.mp4, video_2.mp4). Пути в `gallery.json` и `reviews.json` уже такие.

## Стили и скрипты

- `static/css/main.css`. Цвета, шрифты, радиусы — переменные в начале файла.
- Против обрезания текста: крупные цифры масштабируются от ширины своей карточки (container queries, `cqi`), длинные слова в заголовках переносятся по слогам с дефисом (`main.js` → `hyphenate`), цена и ₽ никогда не разрываются.
- `static/js/main.js` — курсор, анимации, табы, формы, галерея, тренажёр паролей.
- 3D: `src/hero3d.js` → собрать: `npm i three esbuild && npx esbuild src/hero3d.js --bundle --minify --format=iife --outfile=static/js/hero3d.js`.
