import io

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response
from sqlalchemy.orm import Session
from PIL import Image

from .. import models
from ..database import get_db
from ..deps import get_current_user, require_admin
from ..config import settings
from .tenants import get_tenant_or_404, assert_self_or_admin, assert_not_locked_for_tenant

router = APIRouter(prefix="/tenants", tags=["aadhar-photo"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}


@router.post("/{tenant_id}/aadhar-photo")
def upload_aadhar_photo(
    tenant_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),  # tenant uploads their own, or admin on their behalf
):
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    assert_not_locked_for_tenant(t, user)

    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Please upload a JPG, PNG, or WEBP image")

    raw = file.file.read()
    try:
        img = Image.open(io.BytesIO(raw))
        img = img.convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read that image file")

    # resize so the longest side is at most max_photo_dim, then compress
    w, h = img.size
    longest = max(w, h)
    if longest > settings.max_photo_dim:
        scale = settings.max_photo_dim / longest
        img = img.resize((int(w * scale), int(h * scale)))

    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=settings.jpeg_quality, optimize=True)

    t.aadhar_photo_data = buf.getvalue()
    t.aadhar_photo_mime = "image/jpeg"
    db.commit()
    return {"ok": True, "has_aadhar_photo": True}


@router.get("/{tenant_id}/aadhar-photo")
def get_aadhar_photo(
    tenant_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    if not t.aadhar_photo_data:
        raise HTTPException(status_code=404, detail="No Aadhar photo on file")
    return Response(content=t.aadhar_photo_data, media_type=t.aadhar_photo_mime or "image/jpeg")


@router.delete("/{tenant_id}/aadhar-photo")
def delete_aadhar_photo(
    tenant_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    t = get_tenant_or_404(db, tenant_id)
    t.aadhar_photo_data = None
    t.aadhar_photo_mime = None
    db.commit()
    return {"ok": True}
