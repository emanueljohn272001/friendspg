"""
Run once after installing dependencies:  python seed.py
Creates the database tables and a default admin login using the
ADMIN_PHONE / ADMIN_PASSWORD values from your .env file.
"""
from app.database import Base, engine, SessionLocal
from app.config import settings
from app import models
from app.security import hash_password

Base.metadata.create_all(bind=engine)

db = SessionLocal()
try:
    existing = db.query(models.User).filter(models.User.phone == settings.admin_phone).first()
    if existing:
        print(f"Admin already exists for phone {settings.admin_phone}, nothing to do.")
    else:
        admin = models.User(
            phone=settings.admin_phone,
            name=settings.admin_name,
            password_hash=hash_password(settings.admin_password),
            role=models.Role.admin,
            must_change_password=False,
        )
        db.add(admin)
        db.commit()
        print("Created admin account:")
        print(f"  phone:    {settings.admin_phone}")
        print(f"  password: {settings.admin_password}")
        print("Change this password after first login in production.")
finally:
    db.close()
