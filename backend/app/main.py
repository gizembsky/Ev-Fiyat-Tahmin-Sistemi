"""EVA API. Çalıştır: uvicorn app.main:app --reload --port 8000"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.services.predictor import Predictor


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.predictor = Predictor()      # model eğitim gerektirmeden diskten yüklenir
    except Exception as e:                      # model yoksa API ayakta kalır, endpoint'ler 503 döner
        app.state.predictor = None
        print(f"[EVA] Model yüklenemedi: {e}")
    yield


app = FastAPI(title="EVA – Akıllı Ev Değerleme API", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(router)
