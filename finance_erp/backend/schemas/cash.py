from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from ..models.cash import BankAccountType, TransactionDirection, ReconciliationStatus


class BankAccountCreate(BaseModel):
    account_name: str
    account_number: Optional[str] = None
    bank_name: Optional[str] = None
    account_type: BankAccountType = BankAccountType.CHECKING
    currency_code: str = "MMK"
    opening_balance: float = 0.0


class BankAccountOut(BaseModel):
    id: int
    account_name: str
    account_number: Optional[str] = None
    bank_name: Optional[str] = None
    account_type: BankAccountType
    currency_code: str
    opening_balance: float
    current_balance: float
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class BankTransactionCreate(BaseModel):
    bank_account_id: int
    date: date
    description: str
    reference: Optional[str] = None
    direction: TransactionDirection
    amount: float
    currency_code: str = "MMK"
    exchange_rate: float = 1.0


class BankTransactionOut(BaseModel):
    id: int
    bank_account_id: int
    bank_account_name: Optional[str] = None
    date: date
    description: Optional[str] = None
    reference: Optional[str] = None
    direction: TransactionDirection
    amount: float
    currency_code: str
    status: ReconciliationStatus
    reconciliation_date: Optional[date] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PettyCashFundCreate(BaseModel):
    name: str
    currency_code: str = "MMK"
    balance: float = 0.0
    custodian: Optional[str] = None


class PettyCashFundOut(BaseModel):
    id: int
    name: str
    currency_code: str
    balance: float
    custodian: Optional[str] = None
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PettyCashTransactionCreate(BaseModel):
    fund_id: int
    date: date
    description: str
    direction: TransactionDirection
    amount: float
    receipt_no: Optional[str] = None
    notes: Optional[str] = None


class PettyCashTransactionOut(BaseModel):
    id: int
    fund_id: int
    fund_name: Optional[str] = None
    date: date
    description: Optional[str] = None
    direction: TransactionDirection
    amount: float
    currency_code: str
    receipt_no: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
