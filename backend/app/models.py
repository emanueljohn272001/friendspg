import enum
from datetime import date, datetime

from sqlalchemy import (
    Column, Integer, String, Boolean, Date, DateTime, ForeignKey, Enum,
    Numeric, LargeBinary, UniqueConstraint
)
from sqlalchemy.orm import relationship

from .database import Base


class Role(str, enum.Enum):
    admin = "admin"
    tenant = "tenant"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(15), unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=False)
    role = Column(Enum(Role), nullable=False, default=Role.tenant)
    must_change_password = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    tenant_profile = relationship(
        "TenantProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class Building(Base):
    __tablename__ = "buildings"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)

    rooms = relationship("Room", back_populates="building", cascade="all, delete-orphan", order_by="Room.room_number")


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (UniqueConstraint("building_id", "room_number", name="uq_building_room"),)

    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    room_number = Column(String(20), nullable=False)
    total_beds = Column(Integer, nullable=False, default=1)

    building = relationship("Building", back_populates="rooms")
    tenants = relationship("TenantProfile", back_populates="room")


class TenantProfile(Base):
    __tablename__ = "tenant_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    aadhar_number = Column(String(20), nullable=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=False, index=True)

    joining_date = Column(Date, nullable=False)
    vacated_date = Column(Date, nullable=True, index=True)  # set only when the tenant actually leaves

    father_name = Column(String, nullable=True)
    father_phone = Column(String(15), nullable=True)
    permanent_address = Column(String, nullable=True)

    qualification = Column(String, nullable=True, default="studying")  # studying | employed | unemployed
    college_office_address = Column(String, nullable=True)

    guardian_address = Column(String, nullable=True)
    guardian_phone = Column(String(15), nullable=True)

    deposit_amount = Column(Numeric(10, 2), nullable=False, default=0)
    refund_amount = Column(Numeric(10, 2), default=0)
    fee_per_month = Column(Numeric(10, 2), nullable=False, default=0)

    rules_agreed = Column(Boolean, nullable=False, default=False)
    aadhar_on_file = Column(Boolean, default=False)  # physical/scanned copy held by office

    # Self-registration workflow: admin creates the record with just the
    # business-critical fields (room, dates, money); the tenant fills in the
    # rest themselves from their own restricted login. profile_submitted
    # flips true once they've completed it; verified flips true once admin
    # has checked it against the physical Aadhar card and locked it from
    # further tenant edits.
    profile_submitted = Column(Boolean, nullable=False, default=False)
    verified = Column(Boolean, nullable=False, default=False)

    # Photo stored directly in Postgres (not the filesystem) so it survives
    # free-tier hosts that wipe local disk between restarts.
    aadhar_photo_data = Column(LargeBinary, nullable=True)
    aadhar_photo_mime = Column(String, nullable=True)

    vacate_notice_date = Column(Date, nullable=True)   # advance notice given
    planned_vacate_date = Column(Date, nullable=True)   # date they intend to leave

    room = relationship("Room", back_populates="tenants")
    user = relationship("User", back_populates="tenant_profile")
    payments = relationship("Payment", back_populates="tenant", cascade="all, delete-orphan")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenant_profiles.id"), nullable=False)
    month = Column(String(7), nullable=False)  # 'YYYY-MM'
    paid_on = Column(Date, default=date.today)
    amount = Column(Numeric(10, 2), nullable=False)

    tenant = relationship("TenantProfile", back_populates="payments")
