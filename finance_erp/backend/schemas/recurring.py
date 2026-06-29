from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional

class RecurringTemplateBase(BaseModel):
    template_type: str
    frequency: str
    next_run_date: date
    payload: str
    is_active: Optional[bool] = True

class RecurringTemplateCreate(RecurringTemplateBase):
    pass

class RecurringTemplateOut(RecurringTemplateBase):
    id: int
    last_run_date: Optional[date] = None
    created_at: datetime

    class Config:
        from_attributes = True
