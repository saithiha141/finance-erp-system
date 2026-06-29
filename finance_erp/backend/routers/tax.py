from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import date, datetime
from ..database import get_db
from ..models.auth import User
from ..models.ap_ar import TaxRate, TaxFiling, Invoice, FilingStatus
from ..schemas.ap_ar import (
    TaxRateCreate, TaxRateUpdate, TaxRateOut,
    TaxFilingCreate, TaxFilingUpdate, TaxFilingOut,
)
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/tax", tags=["tax"])


@router.get("/rates", response_model=List[TaxRateOut])
def list_tax_rates(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(TaxRate).order_by(TaxRate.name).all()


@router.post("/rates", response_model=TaxRateOut)
def create_tax_rate(data: TaxRateCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rate = TaxRate(name=data.name, rate=data.rate, tax_type=data.tax_type)
    db.add(rate)
    db.commit()
    db.refresh(rate)
    log_audit(db, current_user, "create", "tax_rate", rate.id, {"name": data.name, "rate": data.rate})
    return rate


@router.put("/rates/{rate_id}", response_model=TaxRateOut)
def update_tax_rate(rate_id: int, data: TaxRateUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rate = db.query(TaxRate).filter(TaxRate.id == rate_id).first()
    if not rate:
        raise HTTPException(status_code=404, detail="Tax rate not found")
    changes = {}
    if data.name is not None:
        changes["name"] = data.name
        rate.name = data.name
    if data.rate is not None:
        changes["rate"] = data.rate
        rate.rate = data.rate
    if data.tax_type is not None:
        changes["tax_type"] = data.tax_type.value
        rate.tax_type = data.tax_type
    if data.is_active is not None:
        changes["is_active"] = data.is_active
        rate.is_active = data.is_active
    db.commit()
    db.refresh(rate)
    if changes:
        log_audit(db, current_user, "update", "tax_rate", rate_id, changes)
    return rate


@router.get("/filings", response_model=List[TaxFilingOut])
def list_tax_filings(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    filings = db.query(TaxFiling).order_by(TaxFiling.period_start.desc()).all()
    result = []
    for f in filings:
        result.append(TaxFilingOut(
            id=f.id, tax_rate_id=f.tax_rate_id,
            tax_rate_name=f.tax_rate.name if f.tax_rate else None,
            tax_rate=f.tax_rate.rate if f.tax_rate else None,
            period_start=f.period_start, period_end=f.period_end,
            total_sales=f.total_sales, total_tax=f.total_tax,
            status=f.status, filed_date=f.filed_date, notes=f.notes,
            created_at=f.created_at,
        ))
    return result


@router.post("/filings", response_model=TaxFilingOut)
def create_tax_filing(data: TaxFilingCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tax_rate = db.query(TaxRate).filter(TaxRate.id == data.tax_rate_id).first()
    if not tax_rate:
        raise HTTPException(status_code=404, detail="Tax rate not found")
    filing = TaxFiling(
        tax_rate_id=data.tax_rate_id,
        period_start=data.period_start, period_end=data.period_end,
        total_sales=data.total_sales, total_tax=data.total_tax,
        notes=data.notes,
    )
    db.add(filing)
    db.commit()
    db.refresh(filing)
    log_audit(db, current_user, "create", "tax_filing", filing.id, {"period": f"{data.period_start} to {data.period_end}"})
    return TaxFilingOut(
        id=filing.id, tax_rate_id=filing.tax_rate_id,
        tax_rate_name=tax_rate.name, tax_rate=tax_rate.rate,
        period_start=filing.period_start, period_end=filing.period_end,
        total_sales=filing.total_sales, total_tax=filing.total_tax,
        status=filing.status, filed_date=filing.filed_date, notes=filing.notes,
        created_at=filing.created_at,
    )


@router.put("/filings/{filing_id}", response_model=TaxFilingOut)
def update_tax_filing(filing_id: int, data: TaxFilingUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    filing = db.query(TaxFiling).filter(TaxFiling.id == filing_id).first()
    if not filing:
        raise HTTPException(status_code=404, detail="Tax filing not found")
    changes = {}
    if data.status is not None:
        changes["status"] = data.status.value
        filing.status = data.status
    if data.filed_date is not None:
        changes["filed_date"] = str(data.filed_date)
        filing.filed_date = data.filed_date
    if data.notes is not None:
        changes["notes"] = data.notes
        filing.notes = data.notes
    db.commit()
    db.refresh(filing)
    if changes:
        log_audit(db, current_user, "update", "tax_filing", filing_id, changes)
    tax_rate = filing.tax_rate
    return TaxFilingOut(
        id=filing.id, tax_rate_id=filing.tax_rate_id,
        tax_rate_name=tax_rate.name if tax_rate else None,
        tax_rate=tax_rate.rate if tax_rate else None,
        period_start=filing.period_start, period_end=filing.period_end,
        total_sales=filing.total_sales, total_tax=filing.total_tax,
        status=filing.status, filed_date=filing.filed_date, notes=filing.notes,
        created_at=filing.created_at,
    )


@router.get("/report")
def tax_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    invoices = db.query(Invoice).filter(
        Invoice.date >= start_date,
        Invoice.date <= end_date,
        Invoice.tax_rate_id.isnot(None),
    ).all()

    tax_rates = db.query(TaxRate).all()
    rate_map = {r.id: r for r in tax_rates}

    by_rate = {}
    total_sales = 0.0
    total_tax = 0.0

    for inv in invoices:
        tr = rate_map.get(inv.tax_rate_id)
        if not tr:
            continue
        key = (tr.id, tr.name, tr.rate)
        if key not in by_rate:
            by_rate[key] = {"sales": 0.0, "tax": 0.0}
        by_rate[key]["sales"] += inv.amount
        by_rate[key]["tax"] += inv.tax_amount or (inv.amount * tr.rate / 100)
        total_sales += inv.amount
        total_tax += inv.tax_amount or (inv.amount * tr.rate / 100)

    breakdown = [
        {"tax_rate_id": rid, "name": name, "rate": rate, "sales": round(v["sales"], 2), "tax": round(v["tax"], 2)}
        for (rid, name, rate), v in by_rate.items()
    ]

    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "total_sales": round(total_sales, 2),
        "total_tax": round(total_tax, 2),
        "breakdown": breakdown,
    }
