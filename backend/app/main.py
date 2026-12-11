from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, public
from app.core.config import settings
from app.core.security import get_password_hash
from app.db.session import Base, SessionLocal, engine
from app.models.models import Admin


def ensure_default_admin():
    db = SessionLocal()
    try:
        if db.query(Admin).count() == 0:
            default_admin = Admin(
                username=settings.DEFAULT_ADMIN_USERNAME,
                hashed_password=get_password_hash(settings.DEFAULT_ADMIN_PASSWORD),
            )
            db.add(default_admin)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_default_admin()
    yield


app = FastAPI(
    title="Students Test API",
    description="O'quvchilar va talabalar uchun onlayn test platformasi API",
    version="1.0.0",
    lifespan=lifespan,
)

origins = [
    settings.FRONTEND_URL,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(set(origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(public.router)
app.include_router(admin.router)


@app.get("/")
def root():
    return {"message": "Students Test API ishlayapti", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}
