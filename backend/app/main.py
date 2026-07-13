from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
from .config import settings
from .routers import auth, tenants, photos, buildings

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Friends Luxury PG API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(tenants.router)
app.include_router(photos.router)
app.include_router(buildings.router)


@app.get("/")
def root():
    return {"status": "ok", "service": "Friends Luxury PG API"}
