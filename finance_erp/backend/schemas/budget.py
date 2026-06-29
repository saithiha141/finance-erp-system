from pydantic import BaseModel
from datetime import datetime

class BudgetBase(BaseModel):
    account_id: int
    amount: float
    month: str  # "YYYY-MM" format

class BudgetCreate(BudgetBase):
    pass

class BudgetUpdate(BaseModel):
    amount: float

class BudgetOut(BaseModel):
    id: int
    account_id: int
    account_code: str
    account_name: str
    amount: float
    month: str
    created_at: datetime

    class Config:
        from_attributes = True
