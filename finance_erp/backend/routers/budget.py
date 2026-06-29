from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.ledger import Account, JournalLine, JournalEntry, AccountType
from ..models.budget import Budget
from ..schemas.budget import BudgetCreate, BudgetOut
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/budgets", tags=["budgets"])

@router.get("", response_model=List[BudgetOut])
def list_budgets(month: str = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Budget)
    if month:
        q = q.filter(Budget.month == month)
    budgets = q.all()
    res = []
    for b in budgets:
        res.append(BudgetOut(
            id=b.id,
            account_id=b.account_id,
            account_code=b.account.code,
            account_name=b.account.name,
            amount=b.amount,
            month=b.month,
            created_at=b.created_at
        ))
    return res

@router.post("", response_model=BudgetOut)
def create_budget(data: BudgetCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Budget).filter(Budget.account_id == data.account_id, Budget.month == data.month).first()
    if existing:
        existing.amount = data.amount
        db.commit()
        db.refresh(existing)
        log_audit(db, current_user, "update", "budget", existing.id, {"amount": data.amount})
        b = existing
    else:
        b = Budget(**data.model_dump())
        db.add(b)
        db.commit()
        db.refresh(b)
        log_audit(db, current_user, "create", "budget", b.id, {"amount": data.amount})
    return BudgetOut(
        id=b.id,
        account_id=b.account_id,
        account_code=b.account.code,
        account_name=b.account.name,
        amount=b.amount,
        month=b.month,
        created_at=b.created_at
    )

@router.delete("/{budget_id}")
def delete_budget(budget_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    b = db.query(Budget).filter(Budget.id == budget_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Budget not found")
    log_audit(db, current_user, "delete", "budget", budget_id)
    db.delete(b)
    db.commit()
    return {"message": "Budget deleted", "id": budget_id}

@router.get("/variance")
def budget_variance(month: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    import calendar
    try:
        y, m = map(int, month.split("-"))
        start_date = date(y, m, 1)
        last_day = calendar.monthrange(y, m)[1]
        end_date = date(y, m, last_day)
    except Exception:
        raise HTTPException(status_code=400, detail="Month must be YYYY-MM format")

    accounts = db.query(Account).filter(Account.is_active == True).order_by(Account.code).all()
    budgets = db.query(Budget).filter(Budget.month == month).all()
    budget_map = {b.account_id: b.amount for b in budgets}

    result = []
    for acc in accounts:
        budget_amt = budget_map.get(acc.id, 0.0)

        if acc.type in (AccountType.REVENUE, AccountType.EXPENSE):
            debit = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(JournalEntry).filter(
                JournalLine.account_id == acc.id,
                JournalEntry.is_posted == True,
                JournalEntry.date >= start_date,
                JournalEntry.date <= end_date
            ).scalar()
            credit = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(JournalEntry).filter(
                JournalLine.account_id == acc.id,
                JournalEntry.is_posted == True,
                JournalEntry.date >= start_date,
                JournalEntry.date <= end_date
            ).scalar()

            if acc.type == AccountType.REVENUE:
                actual = credit - debit
            else:
                actual = debit - credit
        else:
            debit = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(JournalEntry).filter(
                JournalLine.account_id == acc.id,
                JournalEntry.is_posted == True,
                JournalEntry.date <= end_date
            ).scalar()
            credit = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(JournalEntry).filter(
                JournalLine.account_id == acc.id,
                JournalEntry.is_posted == True,
                JournalEntry.date <= end_date
            ).scalar()

            if acc.type == AccountType.ASSET:
                actual = (acc.opening_balance or 0) + debit - credit
            else:
                actual = (acc.opening_balance or 0) + credit - debit

        actual = round(actual, 2)
        variance = round(actual - budget_amt, 2)
        percent = round((actual / budget_amt) * 100, 2) if budget_amt > 0 else (100.0 if actual > 0 else 0.0)

        result.append({
            "account_id": acc.id,
            "account_code": acc.code,
            "account_name": acc.name,
            "account_type": acc.type.value,
            "budget": budget_amt,
            "actual": actual,
            "variance": variance,
            "percentage": percent
        })

    return {
        "month": month,
        "items": result
    }
