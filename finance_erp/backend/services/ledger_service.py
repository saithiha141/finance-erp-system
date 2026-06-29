from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models.ledger import Account, JournalEntry, JournalLine, AccountType, VoucherType
from datetime import date


def get_next_voucher_no(db: Session, voucher_type: VoucherType) -> str:
    prefix = {"jv": "JV", "pv": "PV", "rv": "RV", "cv": "CV"}[voucher_type.value]
    today = date.today()
    count = (
        db.query(func.count(JournalEntry.id))
        .filter(
            JournalEntry.voucher_no.like(f"{prefix}-{today.strftime('%Y%m')}%"),
        )
        .scalar()
    ) + 1
    return f"{prefix}-{today.strftime('%Y%m')}-{count:04d}"


def post_journal_entry(db: Session, entry_id: int) -> JournalEntry:
    entry = db.query(JournalEntry).filter(JournalEntry.id == entry_id).first()
    if not entry:
        raise ValueError("Entry not found")
    if entry.is_posted:
        raise ValueError("Entry already posted")

    total_debit = sum(line.debit for line in entry.lines)
    total_credit = sum(line.credit for line in entry.lines)
    if abs(total_debit - total_credit) > 0.001:
        raise ValueError(f"Debit ({total_debit}) does not equal Credit ({total_credit})")

    entry.is_posted = True
    entry.posted_at = func.now()
    db.commit()
    db.refresh(entry)
    return entry


def get_account_balance(db: Session, account_id: int) -> float:
    debit_total = (
        db.query(func.coalesce(func.sum(JournalLine.debit), 0))
        .join(JournalEntry)
        .filter(
            JournalLine.account_id == account_id,
            JournalEntry.is_posted == True,
        )
        .scalar()
    )
    credit_total = (
        db.query(func.coalesce(func.sum(JournalLine.credit), 0))
        .join(JournalEntry)
        .filter(
            JournalLine.account_id == account_id,
            JournalEntry.is_posted == True,
        )
        .scalar()
    )
    account = db.query(Account).filter(Account.id == account_id).first()
    if not account:
        return 0.0
    if account.type in (AccountType.ASSET, AccountType.EXPENSE):
        return (account.opening_balance or 0) + debit_total - credit_total
    return (account.opening_balance or 0) + credit_total - debit_total
