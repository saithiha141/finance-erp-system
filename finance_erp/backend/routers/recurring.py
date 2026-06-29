from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import json
from typing import List
from datetime import date, timedelta
from ..database import get_db
from ..models.auth import User
from ..models.recurring import RecurringTemplate
from ..models.ledger import JournalEntry, JournalLine, Account, VoucherType
from ..models.ap_ar import Invoice, TaxRate, InvoiceStatus, TransactionType
from ..schemas.recurring import RecurringTemplateCreate, RecurringTemplateOut
from ..services.auth_service import get_current_user
from ..services.ledger_service import get_next_voucher_no
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/recurring", tags=["recurring"])

def increment_date(d: date, frequency: str) -> date:
    if frequency == "weekly":
        return d + timedelta(days=7)
    elif frequency == "monthly":
        import calendar
        m = d.month + 1
        y = d.year
        if m > 12:
            m = 1
            y += 1
        day = min(d.day, calendar.monthrange(y, m)[1])
        return date(y, m, day)
    elif frequency == "annually":
        import calendar
        y = d.year + 1
        m = d.month
        day = min(d.day, calendar.monthrange(y, m)[1])
        return date(y, m, day)
    return d + timedelta(days=30)

@router.get("/templates", response_model=List[RecurringTemplateOut])
def list_templates(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(RecurringTemplate).order_by(RecurringTemplate.id.desc()).all()

@router.post("/templates", response_model=RecurringTemplateOut)
def create_template(data: RecurringTemplateCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    t = RecurringTemplate(**data.model_dump())
    db.add(t)
    db.commit()
    db.refresh(t)
    log_audit(db, current_user, "create", "recurring_template", t.id, {"type": t.template_type, "frequency": t.frequency})
    return t

@router.delete("/templates/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    t = db.query(RecurringTemplate).filter(RecurringTemplate.id == template_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    log_audit(db, current_user, "delete", "recurring_template", template_id)
    db.delete(t)
    db.commit()
    return {"message": "Template deleted", "id": template_id}

@router.post("/run-pending")
def run_pending(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    today = date.today()
    pending = db.query(RecurringTemplate).filter(
        RecurringTemplate.is_active == True,
        RecurringTemplate.next_run_date <= today
    ).all()

    journals_count = 0
    invoices_count = 0

    for t in pending:
        try:
            payload = json.loads(t.payload)
            if t.template_type == "journal_entry":
                # Spawn Journal Entry
                v_type = VoucherType(payload.get("voucher_type", "jv"))
                voucher_no = get_next_voucher_no(db, v_type)
                
                entry = JournalEntry(
                    voucher_no=voucher_no,
                    voucher_type=v_type,
                    date=today,
                    description=f"[RECURRING] {payload.get('description', '')}",
                    created_by=current_user.id
                )
                
                for l in payload.get("lines", []):
                    entry.lines.append(JournalLine(
                        account_id=l["account_id"],
                        description=l.get("description", ""),
                        debit=l.get("debit", 0.0),
                        credit=l.get("credit", 0.0),
                        currency_code=l.get("currency_code", "MMK")
                    ))
                db.add(entry)
                journals_count += 1
                
            elif t.template_type == "invoice":
                # Spawn Invoice
                import random
                inv_no = f"INV-{today.strftime('%Y%m')}-{random.randint(1000, 9999)}"
                amount = payload.get("amount", 0.0)
                tax_rate_id = payload.get("tax_rate_id")
                
                tax_amount = 0.0
                if tax_rate_id:
                    tr = db.query(TaxRate).filter(TaxRate.id == tax_rate_id).first()
                    if tr:
                        tax_amount = round(amount * tr.rate / 100, 2)
                        
                inv = Invoice(
                    invoice_no=inv_no,
                    transaction_type=TransactionType(payload.get("transaction_type", "receivable")),
                    vendor_id=payload.get("vendor_id"),
                    customer_id=payload.get("customer_id"),
                    tax_rate_id=tax_rate_id,
                    date=today,
                    due_date=today + timedelta(days=30), # default 30 days due
                    amount=amount,
                    tax_amount=tax_amount,
                    paid_amount=0.0,
                    balance=amount + tax_amount,
                    status=InvoiceStatus.PENDING,
                    description=f"[RECURRING] {payload.get('description', '')}",
                    created_by=current_user.id
                )
                db.add(inv)
                invoices_count += 1

            # Update schedule
            t.last_run_date = today
            t.next_run_date = increment_date(t.next_run_date, t.frequency)
            db.commit()
            
        except Exception as e:
            db.rollback()
            print(f"[RECURRING ERROR] Failed to run template {t.id}: {e}")

    log_audit(db, current_user, "run_recurring", "spawner", 0, {"journals": journals_count, "invoices": invoices_count})
    return {
        "status": "success",
        "generated_journals": journals_count,
        "generated_invoices": invoices_count
    }
