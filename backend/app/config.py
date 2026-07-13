from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    secret_key: str = "dev-secret-change-me"
    access_token_expire_minutes: int = 480
    database_url: str = "sqlite:///./friends_pg.db"

    admin_phone: str = "9999999999"
    admin_password: str = "admin123"
    admin_name: str = "Hostel Admin"

    max_photo_dim: int = 1400
    jpeg_quality: int = 78

    # comma-separated list, e.g. "https://pg.example.com,https://www.pg.example.com"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        # Neon/most providers hand you a plain "postgresql://..." URL. SQLAlchemy
        # defaults that to the psycopg2 driver, but we install psycopg3 instead
        # (better prebuilt-wheel coverage, no local compiler needed) — so rewrite
        # the scheme automatically rather than making everyone edit their URL.
        url = self.database_url
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url


settings = Settings()
