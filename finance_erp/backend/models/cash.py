from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, Date, Enum as SAEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base
import enum


class BankAccountType(str, enum.Enum):
    CHECKING = "checking"
    SAVINGS = "savings"
    PETTY_CASH = "petty_cash"


class TransactionDirection(str, enum.Enum):
    INFLOW = "inflow"
    OUTFLOW = "outflow"


class ReconciliationStatus(str, enum.Enum):
    PENDING = "pending"
    CLEARED = "cleared"
    RECONCILED = "reconciled"


class BankAccount(Base):
    __tablename__ = "bank_accounts"
    id = Column(Integer, primary_key=True, index=True)
    account_name = Column(String(120), nullable=False)
    account_number = Column(String(50))
    bank_name = Column(String(120))
    account_type = Column(SAEnum(BankAccountType), default=BankAccountType.CHECKING)
    currency_code = Column(String(3), default="MMK")
    opening_balance = Column(Float, default=0.0)
    current_balance = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    branch = relationship("Branch")


class BankTransaction(Base):
    __tablename__ = "bank_transactions"
    id = Column(Integer, primary_key=True, index=True)
    bank_account_id = Column(Integer, ForeignKey("bank_accounts.id"), nullable=False)
    date = Column(Date, nullable=False)
    description = Column(Text)
    reference = Column(String(80))
    direction = Column(SAEnum(TransactionDirection), nullable=False)
    amount = Column(Float, nullable=False)
    currency_code = Column(String(3), default="MMK")
    exchange_rate = Column(Float, default=1.0)
    status = Column(SAEnum(ReconciliationStatus), default=ReconciliationStatus.PENDING)
    reconciliation_date = Column(Date)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    bank_account = relationship("BankAccount")


class PettyCashFund(Base):
    __tablename__ = "petty_cash_funds"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(80), nullable=False)
    currency_code = Column(String(3), default="MMK")
    balance = Column(Float, default=0.0)
    custodian = Column(String(80))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    transactions = relationship("PettyCashTransaction", back_populates="fund")


class PettyCashTransaction(Base):
    __tablename__ = "petty_cash_transactions"
    id = Column(Integer, primary_key=True, index=True)
    fund_id = Column(Integer, ForeignKey("petty_cash_funds.id"), nullable=False)
    date = Column(Date, nullable=False)
    description = Column(Text)
    direction = Column(SAEnum(TransactionDirection), nullable=False)
    amount = Column(Float, nullable=False)
    currency_code = Column(String(3), default="MMK")
    receipt_no = Column(String(30))
    approved_by = Column(Integer, ForeignKey("users.id"))
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    fund = relationship("PettyCashFund", back_populates="transactions")
