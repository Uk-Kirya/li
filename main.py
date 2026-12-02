"""
Los—IT — сайт на FastAPI + Jinja2.

Запуск:
    pip install -r requirements.txt
    uvicorn main:app --reload
    → http://127.0.0.1:8000

Где что лежит:
    templates/pages/      — страницы (собираются из секций)
    templates/sections/   — блоки-секции (переиспользуемые)
    templates/partials/   — шапка, подвал, модалка
    templates/macros/     — кнопки, иконки, форма заявки
    data/*.json           — контент, который часто меняется
    static/               — CSS, JS, шрифты, картинки, видео
"""
import json
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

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
class Lead(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=10, max_length=30)
    format: str = Field("offline", pattern="^(offline|online)$")   # офлайн / онлайн
    age: str = "unknown"                                            # 7-12 | 13-16 | 17+ | unknown
    plan: str = "trial"                                             # trial | group | individual
    agree: str = "1"
    page: str = "/"


@app.post("/api/lead")
def create_lead(lead: Lead):
    # TODO: отправка в Telegram / на почту / в CRM.
    # Пока заявки дописываются в файл leads.jsonl рядом с main.py.
    record = {"created_at": datetime.now().isoformat(timespec="seconds"), **lead.model_dump()}
    with open(BASE_DIR / "leads.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")
    return {"ok": True}
