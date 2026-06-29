from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
from ..database import get_db
from ..models.auth import User
from ..models.ledger import JournalEntry, JournalLine
from ..models.ap_ar import Invoice, InvoiceStatus
from ..schemas.ledger import JournalEntryOut, JournalLineOut
from ..schemas.ap_ar import InvoiceOut
from ..services.auth_service import get_current_user
from ..services.ledger_service import post_journal_entry
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/approvals", tags=["approvals"])


@router.get("/pending")
def list_pending(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Journal Entries: unposted entries
    entries = db.query(JournalEntry).filter(JournalEntry.is_posted == False).order_by(JournalEntry.date.desc()).all()
    entries_out = []
    for e in entries:
        lines = []
        for line in e.lines:
            lines.append(JournalLineOut(
                id=line.id, account_id=line.account_id,
                account_code=line.account.code if line.account else None,
                account_name=line.account.name if line.account else None,
                description=line.description, debit=line.debit, credit=line.credit,
                currency_code=line.currency_code, exchange_rate=line.exchange_rate,
            ))
        entries_out.append(JournalEntryOut(
            id=e.id, voucher_no=e.voucher_no, voucher_type=e.voucher_type,
            date=e.date, description=e.description, is_posted=e.is_posted,
            created_by=e.created_by, approved_by=e.approved_by,
            created_at=e.created_at, posted_at=e.posted_at,
            lines=lines, creator_name=e.creator.full_name if e.creator else None,
        ))

    # Invoices: status PENDING
    invoices = db.query(Invoice).filter(Invoice.status == InvoiceStatus.PENDING).order_by(Invoice.date.desc()).all()
    invoices_out = []
    for inv in invoices:
        tr = inv.tax_rate
        invoices_out.append(InvoiceOut(
            id=inv.id, invoice_no=inv.invoice_no,
            transaction_type=inv.transaction_type,
            vendor_id=inv.vendor_id, customer_id=inv.customer_id,
            tax_rate_id=inv.tax_rate_id,
            tax_rate_name=tr.name if tr else None,
            tax_rate=tr.rate if tr else None,
            vendor_name=inv.vendor.name if inv.vendor else None,
            customer_name=inv.customer.name if inv.customer else None,
            date=inv.date, due_date=inv.due_date,
            amount=inv.amount, tax_amount=inv.tax_amount,
            paid_amount=inv.paid_amount,
            balance=inv.balance, currency_code=inv.currency_code,
            status=inv.status, description=inv.description,
            created_at=inv.created_at,
        ))

    return {
        "journal_entries": entries_out,
        "invoices": invoices_out
    }


@router.post("/journal-entries/{entry_id}/approve")
def approve_journal_entry(entry_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Maker-Checker: Only admins can approve transactions")

    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    if entry.is_posted:
        raise HTTPException(status_code=400, detail="Journal entry already posted")
    if entry.created_by == current_user.id:
        raise HTTPException(status_code=400, detail="Maker-Checker: Creator cannot approve their own journal entry")

    try:
        entry = post_journal_entry(db, entry_id)
        entry.approved_by = current_user.id
        db.commit()
        log_audit(db, current_user, "approve", "journal_entry", entry_id, {"voucher_no": entry.voucher_no})
        return {"message": "Journal entry approved and posted successfully", "id": entry.id}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/journal-entries/{entry_id}/reject")
def reject_journal_entry(entry_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Maker-Checker: Only admins can reject transactions")

    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    if entry.is_posted:
        raise HTTPException(status_code=400, detail="Cannot reject an already posted journal entry")

    voucher_no = entry.voucher_no
    log_audit(db, current_user, "reject", "journal_entry", entry_id, {"voucher_no": voucher_no})
    db.delete(entry)
    db.commit()
    return {"message": "Journal entry rejected and deleted", "id": entry_id}


@router.post("/invoices/{invoice_id}/approve")
def approve_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Maker-Checker: Only admins can approve transactions")

    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status != InvoiceStatus.PENDING:
        raise HTTPException(status_code=400, detail=f"Invoice is not in pending status (current: {inv.status})")
    if inv.created_by == current_user.id:
        raise HTTPException(status_code=400, detail="Maker-Checker: Creator cannot approve their own invoice")

    inv.status = InvoiceStatus.APPROVED
    db.commit()
    log_audit(db, current_user, "approve", "invoice", invoice_id, {"invoice_no": inv.invoice_no})
    return {"message": "Invoice approved successfully", "id": invoice_id}


@router.post("/invoices/{invoice_id}/reject")
def reject_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Maker-Checker: Only admins can reject transactions")

    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status != InvoiceStatus.PENDING:
        raise HTTPException(status_code=400, detail="Invoice is not in pending status")

    inv.status = InvoiceStatus.CANCELLED
    db.commit()
    log_audit(db, current_user, "reject", "invoice", invoice_id, {"invoice_no": inv.invoice_no})
    return {"message": "Invoice rejected and cancelled", "id": invoice_id}
