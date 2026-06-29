from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, Date, Enum as SAEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base
import enum


class AccountType(str, enum.Enum):
    ASSET = "asset"
    LIABILITY = "liability"
    EQUITY = "equity"
    REVENUE = "revenue"
    EXPENSE = "expense"


class AccountCategory(str, enum.Enum):
    CURRENT_ASSET = "current_asset"
    NON_CURRENT_ASSET = "non_current_asset"
    CURRENT_LIABILITY = "current_liability"
    NON_CURRENT_LIABILITY = "non_current_liability"
    OWNERS_EQUITY = "owners_equity"
    OPERATING_REVENUE = "operating_revenue"
    OTHER_REVENUE = "other_revenue"
    OPERATING_EXPENSE = "operating_expense"
    ADMIN_EXPENSE = "admin_expense"
    OTHER_EXPENSE = "other_expense"


class VoucherType(str, enum.Enum):
    JV = "jv"
    PV = "pv"
    RV = "rv"
    CV = "cv"


class Account(Base):
    __tablename__ = "accounts"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    type = Column(SAEnum(AccountType), nullable=False)
    category = Column(SAEnum(AccountCategory), nullable=False)
    description = Column(Text)
    is_active = Column(Boolean, default=True)
    parent_id = Column(Integer, ForeignKey("accounts.id"))
    currency_code = Column(String(3), default="MMK")
    opening_balance = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    parent = relationship("Account", remote_side=[id], backref="children")


class JournalEntry(Base):
    __tablename__ = "journal_entries"
    id = Column(Integer, primary_key=True, index=True)
    voucher_no = Column(String(30), unique=True, nullable=False, index=True)
    voucher_type = Column(SAEnum(VoucherType), nullable=False, default=VoucherType.JV)
    date = Column(Date, nullable=False, index=True)
    description = Column(Text)
    is_posted = Column(Boolean, default=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    posted_at = Column(DateTime(timezone=True))

    lines = relationship(
        "JournalLine", back_populates="entry", cascade="all, delete-orphan", lazy="joined"
    )
    creator = relationship("User", foreign_keys=[created_by])
    approver = relationship("User", foreign_keys=[approved_by])
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    branch = relationship("Branch")


class JournalLine(Base):
    __tablename__ = "journal_lines"
    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("journal_entries.id"), nullable=False)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    description = Column(Text)
    debit = Column(Float, default=0.0)
    credit = Column(Float, default=0.0)
    currency_code = Column(String(3), default="MMK")
    exchange_rate = Column(Float, default=1.0)

    entry = relationship("JournalEntry", back_populates="lines")
    account = relationship("Account", lazy="joined")
