from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from .. import models, schemas
from ..database import get_db
from ..deps import require_admin

router = APIRouter(prefix="/buildings", tags=["buildings"])


def _room_out(room: models.Room, db: Session) -> schemas.RoomOut:
    occupied = (
        db.query(func.count(models.TenantProfile.id))
        .filter(models.TenantProfile.room_id == room.id, models.TenantProfile.vacated_date.is_(None))
        .scalar()
        or 0
    )
    return schemas.RoomOut(
        id=room.id,
        building_id=room.building_id,
        room_number=room.room_number,
        total_beds=room.total_beds,
        occupied_beds=occupied,
        vacant_beds=max(0, room.total_beds - occupied),
    )


def _building_out(b: models.Building, db: Session) -> schemas.BuildingOut:
    rooms = [_room_out(r, db) for r in b.rooms]
    return schemas.BuildingOut(
        id=b.id,
        name=b.name,
        rooms=rooms,
        total_beds=sum(r.total_beds for r in rooms),
        occupied_beds=sum(r.occupied_beds for r in rooms),
        vacant_beds=sum(r.vacant_beds for r in rooms),
    )


@router.get("", response_model=list[schemas.BuildingOut])
def list_buildings(db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)):
    buildings = db.query(models.Building).options(joinedload(models.Building.rooms)).order_by(models.Building.name).all()
    return [_building_out(b, db) for b in buildings]


@router.get("/public", response_model=list[schemas.BuildingOut])
def list_buildings_public(db: Session = Depends(get_db)):
    """
    Unauthenticated — powers the public signup page so a prospective tenant
    can see which buildings/rooms actually have space before picking one.
    Only ever exposes building names, room numbers, and bed counts — nothing
    about existing tenants.
    """
    buildings = db.query(models.Building).options(joinedload(models.Building.rooms)).order_by(models.Building.name).all()
    return [_building_out(b, db) for b in buildings]


@router.post("", response_model=schemas.BuildingOut)
def create_building(
    body: schemas.BuildingCreate, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Building name is required")
    if db.query(models.Building).filter(models.Building.name == name).first():
        raise HTTPException(status_code=400, detail="A building with this name already exists")
    b = models.Building(name=name)
    db.add(b)
    db.commit()
    db.refresh(b)
    return _building_out(b, db)


@router.delete("/{building_id}")
def delete_building(
    building_id: int, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    b = db.query(models.Building).filter(models.Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    occupied = (
        db.query(func.count(models.TenantProfile.id))
        .join(models.Room)
        .filter(models.Room.building_id == building_id, models.TenantProfile.vacated_date.is_(None))
        .scalar()
        or 0
    )
    if occupied:
        raise HTTPException(status_code=400, detail="Cannot delete a building with active tenants in it")
    db.delete(b)  # cascades to rooms
    db.commit()
    return {"ok": True}


@router.post("/{building_id}/rooms", response_model=schemas.RoomOut)
def create_room(
    building_id: int,
    body: schemas.RoomCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    b = db.query(models.Building).filter(models.Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    room_number = body.room_number.strip()
    if not room_number:
        raise HTTPException(status_code=400, detail="Room number is required")
    if body.total_beds < 1:
        raise HTTPException(status_code=400, detail="A room needs at least 1 bed")
    if db.query(models.Room).filter(models.Room.building_id == building_id, models.Room.room_number == room_number).first():
        raise HTTPException(status_code=400, detail="This room number already exists in this building")
    room = models.Room(building_id=building_id, room_number=room_number, total_beds=body.total_beds)
    db.add(room)
    db.commit()
    db.refresh(room)
    return _room_out(room, db)


@router.put("/rooms/{room_id}", response_model=schemas.RoomOut)
def update_room(
    room_id: int,
    body: schemas.RoomUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_admin),
):
    room = db.query(models.Room).filter(models.Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if body.room_number is not None:
        room.room_number = body.room_number.strip()
    if body.total_beds is not None:
        occupied = (
            db.query(func.count(models.TenantProfile.id))
            .filter(models.TenantProfile.room_id == room_id, models.TenantProfile.vacated_date.is_(None))
            .scalar()
            or 0
        )
        if body.total_beds < occupied:
            raise HTTPException(
                status_code=400,
                detail=f"Can't set beds below {occupied} — that many tenants currently occupy this room",
            )
        room.total_beds = body.total_beds
    db.commit()
    db.refresh(room)
    return _room_out(room, db)


@router.delete("/rooms/{room_id}")
def delete_room(
    room_id: int, db: Session = Depends(get_db), _admin: models.User = Depends(require_admin)
):
    room = db.query(models.Room).filter(models.Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    occupied = (
        db.query(func.count(models.TenantProfile.id))
        .filter(models.TenantProfile.room_id == room_id, models.TenantProfile.vacated_date.is_(None))
        .scalar()
        or 0
    )
    if occupied:
        raise HTTPException(status_code=400, detail="Cannot delete a room with active tenants in it")
    db.delete(room)
    db.commit()
    return {"ok": True}
