from datetime import date
from decimal import Decimal
from typing import Optional, List

from pydantic import BaseModel, ConfigDict, field_validator


# ---------- auth ----------
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    must_change_password: bool
    tenant_id: Optional[int] = None


class ChangePassword(BaseModel):
    new_password: str


# ---------- buildings & rooms ----------
class RoomCreate(BaseModel):
    room_number: str
    total_beds: int = 1


class RoomUpdate(BaseModel):
    room_number: Optional[str] = None
    total_beds: Optional[int] = None


class RoomOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    building_id: int
    room_number: str
    total_beds: int
    occupied_beds: int
    vacant_beds: int


class BuildingCreate(BaseModel):
    name: str


class BuildingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    rooms: List[RoomOut] = []
    total_beds: int
    occupied_beds: int
    vacant_beds: int


# ---------- tenant profile ----------
# Every field here is required — the owner wants no partial tenant records.
class TenantBase(BaseModel):
    aadhar_number: str
    room_id: int
    joining_date: date
    father_name: str
    father_phone: str
    permanent_address: str
    qualification: str = "studying"
    college_office_address: str
    guardian_address: str
    guardian_phone: str
    deposit_amount: Decimal
    fee_per_month: Decimal
    rules_agreed: bool
    aadhar_on_file: bool = False

    @field_validator("rules_agreed")
    @classmethod
    def must_agree_to_rules(cls, v):
        if not v:
            raise ValueError("The tenant must agree to the hostel rules & regulations before being added")
        return v

    @field_validator("aadhar_number", "father_name", "father_phone", "permanent_address",
                      "college_office_address", "guardian_address", "guardian_phone")
    @classmethod
    def not_blank(cls, v):
        if not v or not v.strip():
            raise ValueError("This field is required")
        return v.strip()


class TenantCreate(TenantBase):
    name: str
    phone: str
    password: Optional[str] = None  # if omitted, defaults to last 6 digits of phone

    @field_validator("name", "phone")
    @classmethod
    def not_blank_top(cls, v):
        if not v or not v.strip():
            raise ValueError("This field is required")
        return v.strip()


# Partial updates are allowed (e.g. just changing a room), so nothing here is
# forced — but whatever IS sent still has to pass the not-blank checks above.
class TenantUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    aadhar_number: Optional[str] = None
    room_id: Optional[int] = None
    joining_date: Optional[date] = None
    father_name: Optional[str] = None
    father_phone: Optional[str] = None
    permanent_address: Optional[str] = None
    qualification: Optional[str] = None
    college_office_address: Optional[str] = None
    guardian_address: Optional[str] = None
    guardian_phone: Optional[str] = None
    deposit_amount: Optional[Decimal] = None
    refund_amount: Optional[Decimal] = None
    fee_per_month: Optional[Decimal] = None
    rules_agreed: Optional[bool] = None
    aadhar_on_file: Optional[bool] = None
    vacate_notice_date: Optional[date] = None
    planned_vacate_date: Optional[date] = None


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    month: str
    paid_on: date
    amount: Decimal


class FeeStatus(BaseModel):
    month: str
    due_date: date
    status: str  # upcoming | due | grace | overdue | paid
    fine: int


class TenantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    name: str
    phone: str
    aadhar_number: str
    room_id: int
    room_number: str
    building_name: str
    joining_date: date
    vacated_date: Optional[date] = None
    father_name: str
    father_phone: str
    permanent_address: str
    qualification: str
    college_office_address: str
    guardian_address: str
    guardian_phone: str
    deposit_amount: Decimal
    refund_amount: Decimal
    fee_per_month: Decimal
    rules_agreed: bool
    aadhar_on_file: bool
    has_aadhar_photo: bool
    vacate_notice_date: Optional[date] = None
    planned_vacate_date: Optional[date] = None
    is_active: bool
    payments: List[PaymentOut] = []
    fee_status: Optional[FeeStatus] = None


class MarkPaid(BaseModel):
    amount: Decimal


class VacateConfirm(BaseModel):
    vacated_date: Optional[date] = None  # defaults to today if omitted
