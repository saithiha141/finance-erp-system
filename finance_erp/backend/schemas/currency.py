from pydantic import BaseModel
from datetime import date, datetime

class ExchangeRateBase(BaseModel):
    from_currency: str
    to_currency: str
    rate: float
    date: date

class ExchangeRateCreate(ExchangeRateBase):
    pass

class ExchangeRateOut(ExchangeRateBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
