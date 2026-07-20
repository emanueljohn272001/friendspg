import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter

from .. import models, schemas
from ..database import get_db
from ..deps import get_current_user, require_admin
from ..security import hash_password
from ..fee_logic import current_month_due

router = APIRouter(prefix="/tenants", tags=["tenants"])


def serialize(t: models.TenantProfile) -> schemas.TenantOut:
    is_active = t.vacated_date is None
    due = current_month_due(t.joining_date, t.payments) if is_active else None
    fee_status = schemas.FeeStatus(**due) if due else None
    return schemas.TenantOut(
        id=t.id,
        user_id=t.user_id,
        name=t.user.name,
        phone=t.user.phone,
        aadhar_number=t.aadhar_number,
        room_id=t.room_id,
        room_number=t.room.room_number,
        building_name=t.room.building.name,
        joining_date=t.joining_date,
        vacated_date=t.vacated_date,
        father_name=t.father_name,
        father_phone=t.father_phone,
        permanent_address=t.permanent_address,
        qualification=t.qualification,
        college_office_address=t.college_office_address,
        guardian_address=t.guardian_address,
        guardian_phone=t.guardian_phone,
        deposit_amount=t.deposit_amount,
        refund_amount=t.refund_amount,
        fee_per_month=t.fee_per_month,
        rules_agreed=t.rules_agreed,
        aadhar_on_file=t.aadhar_on_file,
        has_aadhar_photo=bool(t.aadhar_photo_data),
        profile_submitted=t.profile_submitted,
        verified=t.verified,
        vacate_notice_date=t.vacate_notice_date,
        planned_vacate_date=t.planned_vacate_date,
        is_active=is_active,
        payments=t.payments,
        fee_status=fee_status,
    )


def get_tenant_or_404(db: Session, tenant_id: int) -> models.TenantProfile:
    t = (
        db.query(models.TenantProfile)
        .options(
            joinedload(models.TenantProfile.user),
            joinedload(models.TenantProfile.room).joinedload(models.Room.building),
        )
        .filter(models.TenantProfile.id == tenant_id)
        .first()
    )
    if not t:
        raise HTTPException(status_code=404, detail="Tenant not found")
    return t


def assert_self_or_admin(tenant: models.TenantProfile, user: models.User):
    if user.role != models.Role.admin and user.id != tenant.user_id:
        raise HTTPException(status_code=403, detail="Not authorized")


def assert_not_locked_for_tenant(tenant: models.TenantProfile, user: models.User):
    """A verified profile can only be changed by an admin, never by the tenant themself."""
    if tenant.verified and user.role != models.Role.admin:
        raise HTTPException(
            status_code=403,
            detail="Your profile has been verified and locked by the hostel office. Contact them to make changes.",
        )


def check_room_capacity(db: Session, room_id: int, exclude_tenant_id: int | None = None):
    room = db.query(models.Room).filter(models.Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=400, detail="Selected room does not exist")
    q = db.query(func.count(models.TenantProfile.id)).filter(
        models.TenantProfile.room_id == room_id,
        models.TenantProfile.vacated_date.is_(None),
    )
    if exclude_tenant_id:
        q = q.filter(models.TenantProfile.id != exclude_tenant_id)
    occupied = q.scalar() or 0
    if occupied >= room.total_beds:
        raise HTTPException(
            status_code=400,
            detail=f"Room {room.room_number} is full ({occupied}/{room.total_beds} beds occupied)",
        )


# ---------- list / search ----------
@router.get("", response_model=list[schemas.TenantOut])
def list_tenants(
    include_vacated: bool = False,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    """Active tenants by default. Pass include_vacated=true to also see archived records."""
    q = db.query(models.TenantProfile).options(
        joinedload(models.TenantProfile.user),
        joinedload(models.TenantProfile.room).joinedload(models.Room.building),
    )
    if not include_vacated:
        q = q.filter(models.TenantProfile.vacated_date.is_(None))
    return [serialize(t) for t in q.all()]


@router.get("/search", response_model=list[schemas.TenantOut])
def search_tenants(
    name: str,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    """
    Searches EVERY tenant record ever created — active or vacated years ago —
    by (partial, case-insensitive) name. Nothing is ever hard-deleted when a
    tenant vacates, so this always finds them.
    """
    name = name.strip()
    if not name:
        return []
    q = (
        db.query(models.TenantProfile)
        .join(models.User)
        .options(
            joinedload(models.TenantProfile.user),
            joinedload(models.TenantProfile.room).joinedload(models.Room.building),
        )
        .filter(models.User.name.ilike(f"%{name}%"))
        .limit(50)
    )
    return [serialize(t) for t in q.all()]


@router.get("/export")
def export_tenants_excel(
    include_vacated: bool = False,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    """
    One-click download of tenant data as an .xlsx file — for when the owner
    needs the data fast (police verification, urgent lookup, no laptop with
    DB access nearby) instead of opening the app or querying the database.
    Includes Aadhar numbers, so treat the downloaded file itself as sensitive:
    don't email it around, and delete old copies once you're done with them.
    """
    q = (
        db.query(models.TenantProfile)
        .join(models.User)
        .options(
            joinedload(models.TenantProfile.user),
            joinedload(models.TenantProfile.room).joinedload(models.Room.building),
        )
        .order_by(models.User.name)
    )
    if not include_vacated:
        q = q.filter(models.TenantProfile.vacated_date.is_(None))
    tenants = q.all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Tenants"

    headers = [
        "Name", "Phone", "Aadhar No.", "Building", "Room", "Status", "Profile Status",
        "Joining Date", "Vacated Date", "Father's Name", "Father's Phone",
        "Permanent Address", "Qualification", "College/Office Address",
        "Guardian Address", "Guardian Phone", "Deposit (₹)", "Refund (₹)",
        "Monthly Fee (₹)", "Rules Agreed", "Aadhar Photo On File",
        "Vacate Notice Date", "Planned Vacate Date",
    ]
    ws.append(headers)
    header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
    for col_idx, _ in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="left", vertical="center")

    for t in tenants:
        is_active = t.vacated_date is None
        profile_status = "Verified" if t.verified else ("Submitted — pending verification" if t.profile_submitted else "Incomplete — not yet filled by tenant")
        ws.append([
            t.user.name,
            t.user.phone,
            t.aadhar_number or "",
            t.room.building.name,
            t.room.room_number,
            "Active" if is_active else "Vacated",
            profile_status,
            t.joining_date.isoformat() if t.joining_date else "",
            t.vacated_date.isoformat() if t.vacated_date else "",
            t.father_name or "",
            t.father_phone or "",
            t.permanent_address or "",
            t.qualification or "",
            t.college_office_address or "",
            t.guardian_address or "",
            t.guardian_phone or "",
            float(t.deposit_amount or 0),
            float(t.refund_amount or 0),
            float(t.fee_per_month or 0),
            "Yes" if t.rules_agreed else "No",
            "Yes" if t.aadhar_photo_data else "No",
            t.vacate_notice_date.isoformat() if t.vacate_notice_date else "",
            t.planned_vacate_date.isoformat() if t.planned_vacate_date else "",
        ])

    widths = [20, 14, 16, 14, 8, 9, 26, 12, 12, 20, 14, 28, 12, 24, 28, 14, 12, 12, 14, 12, 16, 14, 16]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    filename = f"friends-pg-tenants-{date.today().isoformat()}.xlsx"
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("", response_model=schemas.TenantOut)
def create_tenant(
    body: schemas.TenantCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    """
    Admin 'quick add' — only the fields the owner actually controls (room,
    dates, money). The tenant fills in their own Aadhar, family, and guardian
    details from their own login via POST /tenants/{id}/complete-profile —
    that way nobody hands out an admin login just to get a form filled in.
    """
    if db.query(models.User).filter(models.User.phone == body.phone).first():
        raise HTTPException(status_code=400, detail="A user with this phone number already exists")

    check_room_capacity(db, body.room_id)

    default_password = body.password or body.phone[-6:]
    user = models.User(
        phone=body.phone,
        name=body.name,
        password_hash=hash_password(default_password),
        role=models.Role.tenant,
        must_change_password=True,
    )
    db.add(user)
    db.flush()  # get user.id

    profile = models.TenantProfile(
        user_id=user.id,
        room_id=body.room_id,
        joining_date=body.joining_date,
        deposit_amount=body.deposit_amount,
        fee_per_month=body.fee_per_month,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return serialize(get_tenant_or_404(db, profile.id))


@router.get("/{tenant_id}", response_model=schemas.TenantOut)
def get_tenant(
    tenant_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)
):
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    return serialize(t)


@router.put("/{tenant_id}", response_model=schemas.TenantOut)
def update_tenant(
    tenant_id: int,
    body: schemas.TenantUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    t = get_tenant_or_404(db, tenant_id)
    data = body.model_dump(exclude_unset=True)

    if "name" in data and data["name"]:
        t.user.name = data.pop("name").strip()
    if "phone" in data and data["phone"]:
        new_phone = data.pop("phone").strip()
        clash = db.query(models.User).filter(
            models.User.phone == new_phone, models.User.id != t.user_id
        ).first()
        if clash:
            raise HTTPException(status_code=400, detail="Phone number already in use")
        t.user.phone = new_phone

    if "room_id" in data and data["room_id"] and data["room_id"] != t.room_id:
        check_room_capacity(db, data["room_id"], exclude_tenant_id=t.id)

    for field, value in data.items():
        setattr(t, field, value)

    db.commit()
    db.refresh(t)
    return serialize(get_tenant_or_404(db, t.id))


# ---------- self-registration: tenant fills their own details ----------
@router.put("/{tenant_id}/complete-profile", response_model=schemas.TenantOut)
def complete_profile(
    tenant_id: int,
    body: schemas.TenantSelfComplete,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """
    The tenant (or admin, as a fallback) fills in the personal details —
    Aadhar number, family, guardian, rules agreement. Deliberately cannot
    touch room, dates, or money: those fields don't exist on this schema at
    all. Blocked entirely once an admin has verified & locked the profile.
    """
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    assert_not_locked_for_tenant(t, user)

    for field, value in body.model_dump().items():
        setattr(t, field, value)
    t.profile_submitted = True

    db.commit()
    db.refresh(t)
    return serialize(get_tenant_or_404(db, t.id))


@router.post("/{tenant_id}/verify", response_model=schemas.TenantOut)
def verify_profile(
    tenant_id: int, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    """Admin confirms the tenant's self-filled details match their physical Aadhar card, and locks further tenant edits."""
    t = get_tenant_or_404(db, tenant_id)
    t.verified = True
    db.commit()
    db.refresh(t)
    return serialize(t)


@router.post("/{tenant_id}/unlock", response_model=schemas.TenantOut)
def unlock_profile(
    tenant_id: int, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    """Reopens a verified profile for tenant editing — e.g. a correction is needed."""
    t = get_tenant_or_404(db, tenant_id)
    t.verified = False
    db.commit()
    db.refresh(t)
    return serialize(t)


@router.delete("/{tenant_id}")
def delete_tenant(
    tenant_id: int, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    """
    Permanently erases a tenant record — for correcting genuine mistakes only
    (e.g. a duplicate entry). This is NOT how a tenant leaves the hostel —
    use /vacate for that, which keeps their record forever and just frees
    the bed. There is no undo for this endpoint.
    """
    t = get_tenant_or_404(db, tenant_id)
    db.delete(t.user)  # cascades to profile and payments
    db.commit()
    return {"ok": True}


# ---------- fees ----------
@router.post("/{tenant_id}/pay", response_model=schemas.TenantOut)
def mark_paid(
    tenant_id: int,
    body: schemas.MarkPaid,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    t = get_tenant_or_404(db, tenant_id)
    today = date.today()
    month_key = f"{today.year}-{today.month:02d}"

    existing = next((p for p in t.payments if p.month == month_key), None)
    if existing:
        existing.amount = body.amount
        existing.paid_on = today
    else:
        db.add(models.Payment(tenant_id=t.id, month=month_key, amount=body.amount, paid_on=today))
    db.commit()
    db.refresh(t)
    return serialize(t)


# ---------- vacate notice (advance warning — admin or the tenant themself) ----------
@router.put("/{tenant_id}/vacate-notice", response_model=schemas.TenantOut)
def set_vacate_notice(
    tenant_id: int,
    vacate_notice_date: date | None = None,
    planned_vacate_date: date | None = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    t.vacate_notice_date = vacate_notice_date
    t.planned_vacate_date = planned_vacate_date
    db.commit()
    db.refresh(t)
    return serialize(t)


# ---------- actually vacating (frees the bed, archives the record) ----------
@router.post("/{tenant_id}/vacate", response_model=schemas.TenantOut)
def confirm_vacate(
    tenant_id: int,
    body: schemas.VacateConfirm,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """
    Marks the tenant as vacated as of today (or a given date). This is what
    frees their bed and takes them off the active dashboard/room counts —
    their full record is kept in the database forever and stays reachable
    through /tenants/search.
    """
    t = get_tenant_or_404(db, tenant_id)
    assert_self_or_admin(t, user)
    t.vacated_date = body.vacated_date or date.today()
    db.commit()
    db.refresh(t)
    return serialize(t)


@router.post("/{tenant_id}/reactivate", response_model=schemas.TenantOut)
def reactivate_tenant(
    tenant_id: int,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    """Undo an accidental vacate — puts the tenant back on the active dashboard."""
    t = get_tenant_or_404(db, tenant_id)
    check_room_capacity(db, t.room_id, exclude_tenant_id=t.id)
    t.vacated_date = None
    db.commit()
    db.refresh(t)
    return serialize(t)
