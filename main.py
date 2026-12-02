"""
Los—IT — сайт на FastAPI + Jinja2.

Запуск (локально):
    uv sync
    uv run uvicorn main:app --reload
    → http://127.0.0.1:8000

Настройки (SMTP, reCAPTCHA) — в файле .env, образец — env.example.

Где что лежит:
    templates/pages/      — страницы (собираются из секций)
    templates/sections/   — блоки-секции (переиспользуемые)
    templates/partials/   — шапка, подвал, модалка
    templates/macros/     — кнопки, иконки, форма заявки
    data/*.json           — контент, который часто меняется
    static/               — CSS, JS, шрифты, картинки, видео
"""
import json
import logging
import os
from datetime import datetime
from html import escape
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema, MessageType
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

load_dotenv(BASE_DIR / ".env")
log = logging.getLogger("losit")


def env_bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


# ---------- Настройки из .env ----------
# Почта (SMTP) — заявки уходят на LEAD_EMAIL_TO
mail_conf = ConnectionConfig(
    MAIL_USERNAME=os.getenv("MAIL_USERNAME", ""),
    MAIL_PASSWORD=os.getenv("MAIL_PASSWORD", ""),
    MAIL_FROM=os.getenv("MAIL_FROM", "info@los-it.ru"),
    MAIL_PORT=int(os.getenv("MAIL_PORT", "587")),
    MAIL_SERVER=os.getenv("MAIL_SERVER", ""),
    MAIL_FROM_NAME=os.getenv("MAIL_FROM_NAME", "Los—IT"),
    MAIL_STARTTLS=env_bool("MAIL_STARTTLS", True),
    MAIL_SSL_TLS=env_bool("MAIL_SSL_TLS", False),
    USE_CREDENTIALS=env_bool("USE_CREDENTIALS", True),
    VALIDATE_CERTS=env_bool("VALIDATE_CERTS", False),
)
LEAD_EMAIL_TO = os.getenv("LEAD_EMAIL_TO", "info@los-it.ru")

# reCAPTCHA v3: секретный ключ — только на сервере, ключ сайта — в partials/counters.html
RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "")
RECAPTCHA_MIN_SCORE = float(os.getenv("RECAPTCHA_MIN_SCORE", "0.5"))
RECAPTCHA_ACTION = "submit"

app = FastAPI(title="Los—IT", docs_url=None, redoc_url=None)
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=BASE_DIR / "templates")
templates.env.trim_blocks = True      # аккуратный HTML на выходе: без пустых строк от {% %}
templates.env.lstrip_blocks = True


# ---------- Данные ----------
# JSON читается при каждом запросе — правки в data/*.json видны сразу, без перезапуска.
# Когда перейдёшь на БД — замени load() на запросы к ней.
def load(name: str):
    return json.loads((DATA_DIR / f"{name}.json").read_text(encoding="utf-8"))


def render(request: Request, template: str, page: str, **extra):
    """Рендер страницы с общим контекстом (контакты, программа, галерея)."""
    context = {
        "site": load("site"),
        "page": page,
        "demo": False,
        **extra,
    }
    return templates.TemplateResponse(request, template, context)


# ---------- Страницы ----------
@app.get("/", response_class=HTMLResponse)
def index(request: Request):
    return render(
        request, "pages/index.html", page="home",
        program=load("program"), gallery=load("gallery"), reviews=load("reviews"),
    )


@app.get("/programm", response_class=HTMLResponse)
def programm(request: Request):
    return render(request, "pages/programm.html", page="programm", program=load("program"))


@app.get("/gallery", response_class=HTMLResponse)
def gallery(request: Request):
    return render(request, "pages/gallery.html", page="gallery", gallery=load("gallery"))


@app.get("/policy", response_class=HTMLResponse)
def policy(request: Request):
    return render(request, "pages/legal/policy.html", page="policy")


@app.get("/cookies", response_class=HTMLResponse)
def cookies(request: Request):
    return render(request, "pages/legal/cookies.html", page="cookies")


@app.get("/about", response_class=HTMLResponse)
def about(request: Request):
    return render(request, "pages/legal/about.html", page="about")


@app.exception_handler(StarletteHTTPException)
async def not_found(request: Request, exc: StarletteHTTPException):
    if exc.status_code == 404 and not request.url.path.startswith(("/api", "/static")):
        response = render(request, "pages/404.html", page="404")
        response.status_code = 404
        return response
    return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)


# ---------- Заявки с сайта ----------
LABELS = {
    "format": {"offline": "Офлайн (Лоо)", "online": "Онлайн (LosPlatform)"},
    "age": {"7-12": "Ребёнок 7–12 лет", "13-16": "Подросток 13–16 лет", "17+": "Взрослый 17+", "unknown": "Пока не знает"},
    "plan": {"trial": "Пробный урок", "group": "Групповые занятия", "individual": "Индивидуальные занятия"},
}


class Lead(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=10, max_length=30)
    format: str = Field("offline", pattern="^(offline|online)$")   # офлайн / онлайн
    age: str = "unknown"                                            # 7-12 | 13-16 | 17+ | unknown
    plan: str = "trial"                                             # trial | group | individual
    agree: str = "1"
    page: str = "/"
    g_recaptcha_response: str = ""                                  # токен reCAPTCHA v3


async def verify_recaptcha(token: str, ip: str | None) -> bool:
    """Проверка токена reCAPTCHA v3 у Google. Нет токена / нет ключа / низкий балл — False."""
    if not token or not RECAPTCHA_SECRET_KEY:
        return False
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(
                "https://www.google.com/recaptcha/api/siteverify",
                data={"secret": RECAPTCHA_SECRET_KEY, "response": token, "remoteip": ip or ""},
            )
        result = r.json()
    except Exception:
        log.exception("reCAPTCHA: Google не ответил")
        return False
    return (
        result.get("success") is True
        and result.get("action", RECAPTCHA_ACTION) == RECAPTCHA_ACTION
        and float(result.get("score", 0)) >= RECAPTCHA_MIN_SCORE
    )


def lead_email_html(lead: Lead, when: str) -> str:
    rows = [
        ("Имя", escape(lead.name)),
        ("Телефон", f'<a href="tel:{escape(lead.phone)}">{escape(lead.phone)}</a>'),
        ("Формат", LABELS["format"].get(lead.format, lead.format)),
        ("Кто учится", LABELS["age"].get(lead.age, escape(lead.age))),
        ("Тариф", LABELS["plan"].get(lead.plan, escape(lead.plan))),
        ("Страница", escape(lead.page)),
        ("Время", when),
    ]
    trs = "".join(
        f'<tr><td style="padding:8px 16px 8px 0;color:#6d6d68">{k}</td><td style="padding:8px 0;font-weight:600">{v}</td></tr>'
        for k, v in rows
    )
    return f'<h2 style="font-family:Arial,sans-serif">Новая заявка с сайта Los—IT</h2><table style="font-family:Arial,sans-serif;font-size:15px">{trs}</table>'


@app.post("/api/lead")
async def create_lead(lead: Lead, request: Request):
    # 1. Каптча: нет токена или проверка не пройдена — заявку не принимаем
    client_ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "").split(",")[0].strip()
    if not await verify_recaptcha(lead.g_recaptcha_response, client_ip):
        return JSONResponse({"ok": False, "error": "captcha"}, status_code=400)

    when = datetime.now().strftime("%d.%m.%Y %H:%M")
    record = {"created_at": datetime.now().isoformat(timespec="seconds"), **lead.model_dump(exclude={"g_recaptcha_response"})}

    # 2. Копия заявки в файл — на случай, если почта временно недоступна
    with open(BASE_DIR / "leads.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")

    # 3. Письмо на почту
    message = MessageSchema(
        subject=f"Заявка с сайта: {lead.name}, {LABELS['format'].get(lead.format, lead.format)}",
        recipients=[LEAD_EMAIL_TO],
        body=lead_email_html(lead, when),
        subtype=MessageType.html,
    )
    try:
        await FastMail(mail_conf).send_message(message)
    except Exception:
        log.exception("Не удалось отправить письмо с заявкой")
        return JSONResponse({"ok": False, "error": "mail"}, status_code=502)

    return {"ok": True}
