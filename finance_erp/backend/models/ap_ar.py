from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, Date, Enum as SAEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base
import enum


class InvoiceStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING = "pending"
    APPROVED = "approved"
    PAID = "paid"
    OVERDUE = "overdue"
    CANCELLED = "cancelled"


class TransactionType(str, enum.Enum):
    PAYABLE = "payable"
    RECEIVABLE = "receivable"


class TaxType(str, enum.Enum):
    SALES = "sales"
    VAT = "vat"
    WITHHOLDING = "withholding"
    OTHER = "other"


class FilingStatus(str, enum.Enum):
    DRAFT = "draft"
    FILED = "filed"


class TaxRate(Base):
    __tablename__ = "tax_rates"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(80), nullable=False)
    rate = Column(Float, nullable=False)
    tax_type = Column(SAEnum(TaxType), nullable=False, default=TaxType.VAT)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    filings = relationship("TaxFiling", back_populates="tax_rate")


class TaxFiling(Base):
    __tablename__ = "tax_filings"
    id = Column(Integer, primary_key=True, index=True)
    tax_rate_id = Column(Integer, ForeignKey("tax_rates.id"), nullable=False)
    period_start = Column(Date, nullable=False)
    period_end = Column(Date, nullable=False)
    total_sales = Column(Float, default=0.0)
    total_tax = Column(Float, default=0.0)
    status = Column(SAEnum(FilingStatus), default=FilingStatus.DRAFT)
    filed_date = Column(Date)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    tax_rate = relationship("TaxRate", back_populates="filings")


class Vendor(Base):
    __tablename__ = "vendors"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name = Column(String(120), nullable=False)
    contact_person = Column(String(80))
    email = Column(String(120))
    phone = Column(String(30))
    address = Column(Text)
    tax_id = Column(String(50))
    currency_code = Column(String(3), default="MMK")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoices = relationship("Invoice", back_populates="vendor")


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name = Column(String(120), nullable=False)
    contact_person = Column(String(80))
    email = Column(String(120))
    phone = Column(String(30))
    address = Column(Text)
    tax_id = Column(String(50))
    currency_code = Column(String(3), default="MMK")
    credit_limit = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoices = relationship("Invoice", back_populates="customer")


class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True, index=True)
    invoice_no = Column(String(30), unique=True, nullable=False, index=True)
    transaction_type = Column(SAEnum(TransactionType), nullable=False)
    vendor_id = Column(Integer, ForeignKey("vendors.id"))
    customer_id = Column(Integer, ForeignKey("customers.id"))
    tax_rate_id = Column(Integer, ForeignKey("tax_rates.id"), nullable=True)
    date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=False)
    amount = Column(Float, nullable=False)
    tax_amount = Column(Float, default=0.0)
    paid_amount = Column(Float, default=0.0)
    balance = Column(Float, nullable=False)
    currency_code = Column(String(3), default="MMK")
    exchange_rate = Column(Float, default=1.0)
    status = Column(SAEnum(InvoiceStatus), default=InvoiceStatus.DRAFT)
    description = Column(Text)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    vendor = relationship("Vendor", back_populates="invoices")
    customer = relationship("Customer", back_populates="invoices")
    tax_rate = relationship("TaxRate")
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    branch = relationship("Branch")


class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True, index=True)
    payment_no = Column(String(30), unique=True, nullable=False)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_date = Column(Date, nullable=False)
    payment_method = Column(String(50))
    reference = Column(String(80))
    currency_code = Column(String(3), default="MMK")
    exchange_rate = Column(Float, default=1.0)
    notes = Column(Text)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoice = relationship("Invoice")
