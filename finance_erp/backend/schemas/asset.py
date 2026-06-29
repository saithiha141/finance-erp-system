from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

class FixedAssetCreate(BaseModel):
    name: str
    code: str
    purchase_date: date
    purchase_cost: float
    salvage_value: float = 0.0
    useful_life_years: int
    asset_account_id: int
    depreciation_expense_account_id: int

class FixedAssetOut(BaseModel):
    id: int
    name: str
    code: str
    purchase_date: date
    purchase_cost: float
    salvage_value: float
    useful_life_years: int
    accumulated_depreciation: float
    asset_account_id: int
    depreciation_expense_account_id: int
    is_fully_depreciated: bool
    created_at: Optional[datetime] = None
    
    asset_account_name: Optional[str] = None
    asset_account_code: Optional[str] = None
    depreciation_expense_account_name: Optional[str] = None
    depreciation_expense_account_code: Optional[str] = None

    class Config:
        from_attributes = True
