from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import verify_password, create_access_token, hash_password
from ..deps import get_current_user
from .tenants import check_room_capacity

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=schemas.Token)
def signup(body: schemas.TenantSignup, db: Session = Depends(get_db)):
    """
    Public self-registration — a prospective tenant creates their own login
    and picks their own room, no admin action needed. Deposit and monthly
    fee start at 0; the office fills those in when they review the new
    tenant (visible via the "Needs fee & deposit set" flag in the admin
    dashboard). Logs them straight in on success so they can go directly
    into completing their profile.
    """
    if db.query(models.User).filter(models.User.phone == body.phone).first():
        raise HTTPException(
            status_code=400,
            detail="An account with this phone number already exists — try logging in instead.",
        )

    check_room_capacity(db, body.room_id)

    user = models.User(
        phone=body.phone,
        name=body.name,
        password_hash=hash_password(body.password),
        role=models.Role.tenant,
        must_change_password=False,  # they chose their own password just now
    )
    db.add(user)
    db.flush()

    profile = models.TenantProfile(
        user_id=user.id,
        room_id=body.room_id,
        joining_date=date.today(),
        deposit_amount=0,
        fee_per_month=0,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return schemas.Token(
        access_token=token,
        role="tenant",
        name=user.name,
        must_change_password=False,
        tenant_id=profile.id,
    )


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
