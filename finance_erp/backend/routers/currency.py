from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.currency import ExchangeRate
from ..schemas.currency import ExchangeRateCreate, ExchangeRateOut
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/currencies", tags=["currencies"])

@router.get("/rates", response_model=List[ExchangeRateOut])
def list_rates(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rates = db.query(ExchangeRate).order_by(ExchangeRate.date.desc(), ExchangeRate.from_currency).all()
    # Auto-seed basic exchange rates if empty
    if not rates:
        defaults = [
            ("USD", "MMK", 2100.0, date.today()),
            ("EUR", "MMK", 2280.0, date.today()),
            ("SGD", "MMK", 1550.0, date.today()),
            ("THB", "MMK", 58.0, date.today()),
        ]
        for f, t, r, dt in defaults:
            db.add(ExchangeRate(from_currency=f, to_currency=t, rate=r, date=dt))
        db.commit()
        rates = db.query(ExchangeRate).order_by(ExchangeRate.date.desc(), ExchangeRate.from_currency).all()
    return rates

@router.post("/rates", response_model=ExchangeRateOut)
def create_rate(data: ExchangeRateCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(ExchangeRate).filter(
        ExchangeRate.from_currency == data.from_currency.upper(),
        ExchangeRate.to_currency == data.to_currency.upper(),
        ExchangeRate.date == data.date
    ).first()
    if existing:
        existing.rate = data.rate
        db.commit()
        db.refresh(existing)
        log_audit(db, current_user, "update", "exchange_rate", existing.id, {"from": data.from_currency, "rate": data.rate})
        return existing
    
    rate = ExchangeRate(
        from_currency=data.from_currency.upper(),
        to_currency=data.to_currency.upper(),
        rate=data.rate,
        date=data.date
    )
    db.add(rate)
    db.commit()
    db.refresh(rate)
    log_audit(db, current_user, "create", "exchange_rate", rate.id, {"from": data.from_currency, "rate": data.rate})
    return rate

@router.delete("/rates/{rate_id}")
def delete_rate(rate_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rate = db.query(ExchangeRate).filter(ExchangeRate.id == rate_id).first()
    if not rate:
        raise HTTPException(status_code=404, detail="Rate not found")
    log_audit(db, current_user, "delete", "exchange_rate", rate_id)
    db.delete(rate)
    db.commit()
    return {"message": "Rate deleted", "id": rate_id}
