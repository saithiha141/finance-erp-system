from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base

class FixedAsset(Base):
    __tablename__ = "fixed_assets"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(30), unique=True, nullable=False, index=True)
    purchase_date = Column(Date, nullable=False)
    purchase_cost = Column(Float, nullable=False)
    salvage_value = Column(Float, default=0.0)
    useful_life_years = Column(Integer, nullable=False)
    accumulated_depreciation = Column(Float, default=0.0)
    asset_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    depreciation_expense_account_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    is_fully_depreciated = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    asset_account = relationship("Account", foreign_keys=[asset_account_id])
    depreciation_expense_account = relationship("Account", foreign_keys=[depreciation_expense_account_id])
