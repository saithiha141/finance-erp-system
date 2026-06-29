from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
import datetime as _dt
from ..models.ap_ar import InvoiceStatus, TransactionType, TaxType, FilingStatus


class VendorCreate(BaseModel):
    code: str
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: str = "MMK"


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: Optional[str] = None


class VendorOut(BaseModel):
    id: int
    code: str
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: str
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CustomerCreate(BaseModel):
    code: str
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: str = "MMK"
    credit_limit: float = 0.0


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: Optional[str] = None
    credit_limit: Optional[float] = None


class CustomerOut(BaseModel):
    id: int
    code: str
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    tax_id: Optional[str] = None
    currency_code: str
    credit_limit: float
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TaxRateCreate(BaseModel):
    name: str
    rate: float
    tax_type: TaxType = TaxType.VAT


class TaxRateUpdate(BaseModel):
    name: Optional[str] = None
    rate: Optional[float] = None
    tax_type: Optional[TaxType] = None
    is_active: Optional[bool] = None


class TaxRateOut(BaseModel):
    id: int
    name: str
    rate: float
    tax_type: TaxType
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TaxFilingCreate(BaseModel):
    tax_rate_id: int
    period_start: date
    period_end: date
    total_sales: float = 0.0
    total_tax: float = 0.0
    notes: Optional[str] = None


class TaxFilingUpdate(BaseModel):
    status: Optional[FilingStatus] = None
    filed_date: Optional[date] = None
    notes: Optional[str] = None


class TaxFilingOut(BaseModel):
    id: int
    tax_rate_id: int
    tax_rate_name: Optional[str] = None
    tax_rate: Optional[float] = None
    period_start: date
    period_end: date
    total_sales: float
    total_tax: float
    status: FilingStatus
    filed_date: Optional[date] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class InvoiceUpdate(BaseModel):
    invoice_no: Optional[str] = None
    vendor_id: Optional[int] = None
    customer_id: Optional[int] = None
    tax_rate_id: Optional[int] = None
    date: Optional[_dt.date] = None
    due_date: Optional[_dt.date] = None
    amount: Optional[float] = None
    currency_code: Optional[str] = None
    description: Optional[str] = None


class InvoiceCreate(BaseModel):
    invoice_no: str
    transaction_type: TransactionType
    vendor_id: Optional[int] = None
    customer_id: Optional[int] = None
    tax_rate_id: Optional[int] = None
    date: date
    due_date: date
    amount: float
    currency_code: str = "MMK"
    exchange_rate: float = 1.0
    description: Optional[str] = None


class InvoiceOut(BaseModel):
    id: int
    invoice_no: str
    transaction_type: TransactionType
    vendor_id: Optional[int] = None
    customer_id: Optional[int] = None
    tax_rate_id: Optional[int] = None
    tax_rate_name: Optional[str] = None
    tax_rate: Optional[float] = None
    vendor_name: Optional[str] = None
    customer_name: Optional[str] = None
    date: date
    due_date: date
    amount: float
    tax_amount: float
    paid_amount: float
    balance: float
    currency_code: str
    status: InvoiceStatus
    description: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PaymentCreate(BaseModel):
    invoice_id: int
    amount: float
    payment_date: date
    payment_method: Optional[str] = None
    reference: Optional[str] = None
    notes: Optional[str] = None


class PaymentOut(BaseModel):
    id: int
    payment_no: str
    invoice_id: int
    amount: float
    payment_date: date
    payment_method: Optional[str] = None
    reference: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
