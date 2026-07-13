from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import verify_password, create_access_token, hash_password
from ..deps import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=schemas.Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # form.username carries the phone number
    user = db.query(models.User).filter(models.User.phone == form.username.strip()).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect phone number or password")

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    tenant_id = user.tenant_profile.id if user.tenant_profile else None

    return schemas.Token(
        access_token=token,
        role=user.role.value,
        name=user.name,
        must_change_password=user.must_change_password,
        tenant_id=tenant_id,
    )


@router.post("/change-password")
def change_password(
    body: schemas.ChangePassword,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    current_user.password_hash = hash_password(body.new_password)
    current_user.must_change_password = False
    db.commit()
    return {"ok": True}


@router.get("/me")
def me(current_user: models.User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "name": current_user.name,
        "phone": current_user.phone,
        "role": current_user.role.value,
        "tenant_id": current_user.tenant_profile.id if current_user.tenant_profile else None,
    }
