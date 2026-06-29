from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
import datetime as _dt
from ..models.ledger import AccountType, AccountCategory, VoucherType


class AccountCreate(BaseModel):
    code: str
    name: str
    type: AccountType
    category: AccountCategory
    description: Optional[str] = None
    parent_id: Optional[int] = None
    currency_code: str = "MMK"
    opening_balance: float = 0.0


class AccountUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    type: Optional[AccountType] = None
    category: Optional[AccountCategory] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    currency_code: Optional[str] = None


class AccountOut(BaseModel):
    id: int
    code: str
    name: str
    type: AccountType
    category: AccountCategory
    description: Optional[str] = None
    is_active: bool
    parent_id: Optional[int] = None
    currency_code: str
    opening_balance: float
    balance: Optional[float] = 0.0
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class JournalLineCreate(BaseModel):
    account_id: int
    description: Optional[str] = None
    debit: float = 0.0
    credit: float = 0.0
    currency_code: str = "MMK"
    exchange_rate: float = 1.0


class JournalEntryCreate(BaseModel):
    voucher_type: VoucherType = VoucherType.JV
    date: date
    description: str
    lines: List[JournalLineCreate]


class JournalEntryUpdate(BaseModel):
    voucher_type: Optional[VoucherType] = None
    date: Optional[_dt.date] = None
    description: Optional[str] = None
    lines: Optional[List[JournalLineCreate]] = None


class JournalEntryOut(BaseModel):
    id: int
    voucher_no: str
    voucher_type: VoucherType
    date: date
    description: Optional[str] = None
    is_posted: bool
    created_by: int
    approved_by: Optional[int] = None
    created_at: Optional[datetime] = None
    posted_at: Optional[datetime] = None
    lines: List["JournalLineOut"] = []
    creator_name: Optional[str] = None

    class Config:
        from_attributes = True


class JournalLineOut(BaseModel):
    id: int
    account_id: int
    account_code: Optional[str] = None
    account_name: Optional[str] = None
    description: Optional[str] = None
    debit: float
    credit: float
    currency_code: str
    exchange_rate: float

    class Config:
        from_attributes = True
