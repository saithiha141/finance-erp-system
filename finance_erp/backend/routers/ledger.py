from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models.auth import User
from ..models.ledger import Account, JournalEntry, JournalLine, VoucherType
from ..schemas.ledger import (
    AccountCreate, AccountUpdate, AccountOut,
    JournalEntryCreate, JournalEntryUpdate, JournalEntryOut, JournalLineOut,
)
from ..services.auth_service import get_current_user
from ..services.ledger_service import get_next_voucher_no, post_journal_entry, get_account_balance
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/ledger", tags=["ledger"])


@router.get("/accounts", response_model=List[AccountOut])
def list_accounts(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    accounts = db.query(Account).order_by(Account.code).all()
    result = []
    for acc in accounts:
        balance = get_account_balance(db, acc.id)
        result.append(AccountOut(
            id=acc.id, code=acc.code, name=acc.name,
            type=acc.type, category=acc.category,
            description=acc.description, is_active=acc.is_active,
            parent_id=acc.parent_id, currency_code=acc.currency_code,
            opening_balance=acc.opening_balance, balance=balance,
            created_at=acc.created_at,
        ))
    return result


@router.post("/accounts", response_model=AccountOut)
def create_account(data: AccountCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Account).filter(Account.code == data.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Account code already exists")
    acc = Account(**data.model_dump())
    db.add(acc)
    db.commit()
    db.refresh(acc)
    log_audit(db, current_user, "create", "account", acc.id, {"code": data.code, "name": data.name})
    return AccountOut(
        id=acc.id, code=acc.code, name=acc.name,
        type=acc.type, category=acc.category,
        description=acc.description, is_active=acc.is_active,
        parent_id=acc.parent_id, currency_code=acc.currency_code,
        opening_balance=acc.opening_balance, balance=0, created_at=acc.created_at,
    )


@router.put("/accounts/{account_id}", response_model=AccountOut)
def update_account(account_id: int, data: AccountUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only admins can edit accounts")
    acc = db.query(Account).filter(Account.id == account_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    changes = {}
    if data.code is not None:
        changes["code"] = data.code
        acc.code = data.code
    if data.name is not None:
        changes["name"] = data.name
        acc.name = data.name
    if data.type is not None:
        changes["type"] = data.type.value
        acc.type = data.type
    if data.category is not None:
        changes["category"] = data.category.value
        acc.category = data.category
    if data.description is not None:
        changes["description"] = data.description
        acc.description = data.description
    if data.is_active is not None:
        changes["is_active"] = data.is_active
        acc.is_active = data.is_active
    if data.currency_code is not None:
        changes["currency_code"] = data.currency_code
        acc.currency_code = data.currency_code
    db.commit()
    db.refresh(acc)
    if changes:
        log_audit(db, current_user, "update", "account", account_id, changes)
    balance = get_account_balance(db, acc.id)
    return AccountOut(
        id=acc.id, code=acc.code, name=acc.name,
        type=acc.type, category=acc.category,
        description=acc.description, is_active=acc.is_active,
        parent_id=acc.parent_id, currency_code=acc.currency_code,
        opening_balance=acc.opening_balance, balance=balance, created_at=acc.created_at,
    )


@router.delete("/accounts/{account_id}")
def delete_account(account_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only admins can delete accounts")
    acc = db.query(Account).filter(Account.id == account_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    lines_count = db.query(JournalLine).filter(JournalLine.account_id == account_id).count()
    if lines_count > 0:
        raise HTTPException(status_code=400, detail="Cannot delete account with journal entries")
    log_audit(db, current_user, "delete", "account", account_id, {"code": acc.code, "name": acc.name})
    db.delete(acc)
    db.commit()
    return {"message": "Account deleted", "id": account_id}


@router.get("/journal-entries", response_model=List[JournalEntryOut])
def list_entries(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    entries = db.query(JournalEntry).order_by(JournalEntry.date.desc(), JournalEntry.id.desc()).all()
    result = []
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
        result.append(JournalEntryOut(
            id=e.id, voucher_no=e.voucher_no, voucher_type=e.voucher_type,
            date=e.date, description=e.description, is_posted=e.is_posted,
            created_by=e.created_by, approved_by=e.approved_by,
            created_at=e.created_at, posted_at=e.posted_at,
            lines=lines, creator_name=e.creator.full_name if e.creator else None,
        ))
    return result


@router.post("/journal-entries", response_model=JournalEntryOut)
def create_entry(data: JournalEntryCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not data.lines or len(data.lines) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 lines for double entry")
    total_debit = sum(l.debit for l in data.lines)
    total_credit = sum(l.credit for l in data.lines)
    if abs(total_debit - total_credit) > 0.001:
        raise HTTPException(status_code=400, detail=f"Debit ({total_debit}) != Credit ({total_credit})")
    voucher_no = get_next_voucher_no(db, data.voucher_type)
    entry = JournalEntry(
        voucher_no=voucher_no, voucher_type=data.voucher_type,
        date=data.date, description=data.description, created_by=current_user.id,
    )
    for line_data in data.lines:
        account = db.query(Account).filter(Account.id == line_data.account_id).first()
        if not account:
            raise HTTPException(status_code=400, detail=f"Account {line_data.account_id} not found")
        entry.lines.append(JournalLine(
            account_id=line_data.account_id, description=line_data.description,
            debit=line_data.debit, credit=line_data.credit,
            currency_code=line_data.currency_code, exchange_rate=line_data.exchange_rate,
        ))
    db.add(entry)
    db.commit()
    db.refresh(entry)
    log_audit(db, current_user, "create", "journal_entry", entry.id, {
        "voucher_no": voucher_no, "type": data.voucher_type.value, "lines": len(data.lines),
    })
    lines = []
    for line in entry.lines:
        lines.append(JournalLineOut(
            id=line.id, account_id=line.account_id,
            account_code=line.account.code if line.account else None,
            account_name=line.account.name if line.account else None,
            description=line.description, debit=line.debit, credit=line.credit,
            currency_code=line.currency_code, exchange_rate=line.exchange_rate,
        ))
    return JournalEntryOut(
        id=entry.id, voucher_no=entry.voucher_no, voucher_type=entry.voucher_type,
        date=entry.date, description=entry.description, is_posted=entry.is_posted,
        created_by=entry.created_by, approved_by=entry.approved_by,
        created_at=entry.created_at, posted_at=entry.posted_at,
        lines=lines, creator_name=current_user.full_name,
    )


@router.post("/journal-entries/{entry_id}/post")
def post_entry(entry_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Maker-Checker: Only admins can post/approve journal entries")
    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    if entry.created_by == current_user.id:
        raise HTTPException(status_code=400, detail="Maker-Checker: Creator cannot approve/post their own journal entry")
    try:
        entry = post_journal_entry(db, entry_id)
        entry.approved_by = current_user.id
        db.commit()
        log_audit(db, current_user, "post", "journal_entry", entry_id, {"voucher_no": entry.voucher_no})
        return {"message": "Entry posted", "id": entry.id}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/journal-entries/{entry_id}", response_model=JournalEntryOut)
def update_entry(entry_id: int, data: JournalEntryUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    if entry.is_posted:
        raise HTTPException(status_code=400, detail="Cannot edit a posted entry")
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin and entry.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the creator or an admin can edit this entry")
    changes = {}
    if data.voucher_type is not None:
        changes["voucher_type"] = data.voucher_type.value
        entry.voucher_type = data.voucher_type
    if data.date is not None:
        changes["date"] = str(data.date)
        entry.date = data.date
    if data.description is not None:
        changes["description"] = data.description
        entry.description = data.description
    if data.lines is not None:
        if len(data.lines) < 2:
            raise HTTPException(status_code=400, detail="Need at least 2 lines for double entry")
        total_debit = sum(l.debit for l in data.lines)
        total_credit = sum(l.credit for l in data.lines)
        if abs(total_debit - total_credit) > 0.001:
            raise HTTPException(status_code=400, detail=f"Debit ({total_debit}) != Credit ({total_credit})")
        entry.lines.clear()
        for line_data in data.lines:
            account = db.query(Account).filter(Account.id == line_data.account_id).first()
            if not account:
                raise HTTPException(status_code=400, detail=f"Account {line_data.account_id} not found")
            entry.lines.append(JournalLine(
                account_id=line_data.account_id, description=line_data.description,
                debit=line_data.debit, credit=line_data.credit,
                currency_code=line_data.currency_code, exchange_rate=line_data.exchange_rate,
            ))
        changes["lines"] = f"updated to {len(data.lines)} lines"
    db.commit()
    db.refresh(entry)
    if changes:
        log_audit(db, current_user, "update", "journal_entry", entry_id, changes)
    lines = []
    for line in entry.lines:
        lines.append(JournalLineOut(
            id=line.id, account_id=line.account_id,
            account_code=line.account.code if line.account else None,
            account_name=line.account.name if line.account else None,
            description=line.description, debit=line.debit, credit=line.credit,
            currency_code=line.currency_code, exchange_rate=line.exchange_rate,
        ))
    return JournalEntryOut(
        id=entry.id, voucher_no=entry.voucher_no, voucher_type=entry.voucher_type,
        date=entry.date, description=entry.description, is_posted=entry.is_posted,
        created_by=entry.created_by, approved_by=entry.approved_by,
        created_at=entry.created_at, posted_at=entry.posted_at,
        lines=lines, creator_name=entry.creator.full_name if entry.creator else None,
    )


@router.delete("/journal-entries/{entry_id}")
def delete_entry(entry_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    if entry.is_posted:
        raise HTTPException(status_code=400, detail="Cannot delete a posted entry")
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin and entry.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the creator or an admin can delete this entry")
    log_audit(db, current_user, "delete", "journal_entry", entry_id, {"voucher_no": entry.voucher_no})
    db.delete(entry)
    db.commit()
    return {"message": "Entry deleted", "id": entry_id}
