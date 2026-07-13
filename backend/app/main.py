from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import Base, engine
from .config import settings
from .routers import auth, tenants, photos, buildings

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Friends Luxury PG API",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router)
app.include_router(tenants.router)
app.include_router(photos.router)
app.include_router(buildings.router)

# Health Check (Supports GET and HEAD)
@app.api_route("/", methods=["GET", "HEAD"])
async def root():
    return JSONResponse(
        content={
            "status": "ok",
            "service": "Friends Luxury PG API"
        }
    )
