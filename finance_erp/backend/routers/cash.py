from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.cash import (
    BankAccount, BankTransaction, PettyCashFund, PettyCashTransaction,
    TransactionDirection, ReconciliationStatus,
)
from ..schemas.cash import (
    BankAccountCreate, BankAccountOut, BankTransactionCreate, BankTransactionOut,
    PettyCashFundCreate, PettyCashFundOut, PettyCashTransactionCreate, PettyCashTransactionOut,
)
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/cash", tags=["cash"])


@router.get("/bank-accounts", response_model=List[BankAccountOut])
def list_bank_accounts(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(BankAccount).order_by(BankAccount.account_name).all()


@router.post("/bank-accounts", response_model=BankAccountOut)
def create_bank_account(data: BankAccountCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    acc = BankAccount(**data.model_dump(), current_balance=data.opening_balance)
    db.add(acc)
    db.commit()
    db.refresh(acc)
    log_audit(db, current_user, "create", "bank_account", acc.id, {"account_name": data.account_name})
    return acc


@router.get("/bank-transactions", response_model=List[BankTransactionOut])
def list_bank_transactions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    txns = db.query(BankTransaction).order_by(BankTransaction.date.desc()).all()
    result = []
    for t in txns:
        result.append(BankTransactionOut(
            id=t.id, bank_account_id=t.bank_account_id,
            bank_account_name=t.bank_account.account_name if t.bank_account else None,
            date=t.date, description=t.description,
            reference=t.reference, direction=t.direction,
            amount=t.amount, currency_code=t.currency_code,
            status=t.status, reconciliation_date=t.reconciliation_date,
            created_at=t.created_at,
        ))
    return result


@router.post("/bank-transactions", response_model=BankTransactionOut)
def create_bank_transaction(data: BankTransactionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    bank_acc = db.query(BankAccount).filter(BankAccount.id == data.bank_account_id).first()
    if not bank_acc:
        raise HTTPException(status_code=404, detail="Bank account not found")
    txn = BankTransaction(**data.model_dump())
    if txn.direction == TransactionDirection.INFLOW:
        bank_acc.current_balance += txn.amount
    else:
        bank_acc.current_balance -= txn.amount
    db.add(txn)
    db.commit()
    db.refresh(txn)
    log_audit(db, current_user, "create", "bank_transaction", txn.id, {
        "bank_account": bank_acc.account_name, "amount": data.amount, "direction": data.direction,
    })
    return BankTransactionOut(
        id=txn.id, bank_account_id=txn.bank_account_id,
        bank_account_name=bank_acc.account_name,
        date=txn.date, description=txn.description,
        reference=txn.reference, direction=txn.direction,
        amount=txn.amount, currency_code=txn.currency_code,
        status=txn.status, reconciliation_date=txn.reconciliation_date,
        created_at=txn.created_at,
    )


@router.patch("/bank-transactions/{txn_id}/reconcile")
def reconcile_transaction(txn_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    txn = db.query(BankTransaction).filter(BankTransaction.id == txn_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    txn.status = ReconciliationStatus.RECONCILED
    txn.reconciliation_date = date.today()
    db.commit()
    log_audit(db, current_user, "reconcile", "bank_transaction", txn_id)
    return {"message": "Transaction reconciled"}


@router.post("/bank-accounts/{bank_account_id}/upload-statement")
def upload_statement(
    bank_account_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    bank_acc = db.query(BankAccount).filter(BankAccount.id == bank_account_id).first()
    if not bank_acc:
        raise HTTPException(status_code=404, detail="Bank account not found")

    content = file.file.read().decode("utf-8")
    file.file.close()

    import csv
    import io
    from datetime import datetime as dt

    reader = csv.reader(io.StringIO(content))
    rows = list(reader)
    if not rows:
        return {"message": "Empty file", "matches": []}

    header = [col.lower().strip() for col in rows[0]]
    data_rows = rows[1:]

    date_idx, desc_idx, ref_idx, amt_idx = 0, 1, 2, 3
    
    for i, col in enumerate(header):
        if "date" in col:
            date_idx = i
        elif "desc" in col or "memo" in col or "particulars" in col:
            desc_idx = i
        elif "ref" in col or "cheque" in col or "chk" in col:
            ref_idx = i
        elif "amount" in col or "val" in col or "sum" in col:
            amt_idx = i

    unreconciled = db.query(BankTransaction).filter(
        BankTransaction.bank_account_id == bank_account_id,
        BankTransaction.status != ReconciliationStatus.RECONCILED
    ).all()

    matches = []

    for row in data_rows:
        if not row or len(row) <= max(date_idx, desc_idx, ref_idx, amt_idx):
            continue

        try:
            row_date_str = row[date_idx].strip()
            row_date = None
            for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y"):
                try:
                    row_date = dt.strptime(row_date_str, fmt).date()
                    break
                except ValueError:
                    continue
            if not row_date:
                row_date = date.today()

            row_desc = row[desc_idx].strip()
            row_ref = row[ref_idx].strip()

            row_amt_str = row[amt_idx].strip().replace(",", "")
            row_amt = float(row_amt_str)
            row_direction = TransactionDirection.INFLOW if row_amt >= 0 else TransactionDirection.OUTFLOW
            row_amt_abs = abs(row_amt)

        except Exception:
            continue

        best_match = None
        best_score = 0

        for txn in unreconciled:
            score = 0
            
            if abs(txn.amount - row_amt_abs) < 0.01:
                score += 60
            
            if txn.direction == row_direction:
                score += 10
            
            date_diff = abs((txn.date - row_date).days)
            if date_diff == 0:
                score += 20
            elif date_diff == 1:
                score += 15
            elif date_diff == 2:
                score += 10
            elif date_diff <= 3:
                score += 5
            elif date_diff <= 7:
                score += 2
                
            if txn.reference and row_ref and txn.reference.strip().lower() == row_ref.lower():
                score += 20
            
            if txn.description and row_desc:
                txn_desc_l = txn.description.lower()
                row_desc_l = row_desc.lower()
                if txn_desc_l in row_desc_l or row_desc_l in txn_desc_l:
                    score += 10

            if score > best_score:
                best_score = score
                best_match = txn

        recommended = None
        if best_score >= 50 and best_match:
            recommended = {
                "id": best_match.id,
                "date": str(best_match.date),
                "description": best_match.description,
                "reference": best_match.reference,
                "direction": best_match.direction.value,
                "amount": best_match.amount,
                "score": best_score
            }

        matches.append({
            "statement_row": {
                "date": str(row_date),
                "description": row_desc,
                "reference": row_ref,
                "amount": row_amt_abs,
                "direction": row_direction.value
            },
            "recommended_match": recommended
        })

    log_audit(db, current_user, "upload_statement", "bank_account", bank_account_id, {"rows_processed": len(matches)})
    return {"message": f"Parsed {len(matches)} rows from statement.", "matches": matches}


@router.get("/petty-cash", response_model=List[PettyCashFundOut])
def list_petty_cash(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(PettyCashFund).all()


@router.post("/petty-cash", response_model=PettyCashFundOut)
def create_petty_cash(data: PettyCashFundCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    fund = PettyCashFund(**data.model_dump())
    db.add(fund)
    db.commit()
    db.refresh(fund)
    log_audit(db, current_user, "create", "petty_cash_fund", fund.id, {"name": data.name})
    return fund


@router.get("/petty-cash-transactions", response_model=List[PettyCashTransactionOut])
def list_petty_cash_transactions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    txns = db.query(PettyCashTransaction).order_by(PettyCashTransaction.date.desc()).all()
    result = []
    for t in txns:
        result.append(PettyCashTransactionOut(
            id=t.id, fund_id=t.fund_id,
            fund_name=t.fund.name if t.fund else None,
            date=t.date, description=t.description,
            direction=t.direction, amount=t.amount,
            currency_code=t.currency_code,
            receipt_no=t.receipt_no, notes=t.notes,
            created_at=t.created_at,
        ))
    return result


@router.post("/petty-cash-transactions", response_model=PettyCashTransactionOut)
def create_petty_cash_transaction(data: PettyCashTransactionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    fund = db.query(PettyCashFund).filter(PettyCashFund.id == data.fund_id).first()
    if not fund:
        raise HTTPException(status_code=404, detail="Petty cash fund not found")
    txn = PettyCashTransaction(**data.model_dump())
    if txn.direction == TransactionDirection.INFLOW:
        fund.balance += txn.amount
    else:
        fund.balance -= txn.amount
    db.add(txn)
    db.commit()
    db.refresh(txn)
    log_audit(db, current_user, "create", "petty_cash_transaction", txn.id, {
        "fund": fund.name, "amount": data.amount, "direction": data.direction,
    })
    return PettyCashTransactionOut(
        id=txn.id, fund_id=txn.fund_id,
        fund_name=fund.name,
        date=txn.date, description=txn.description,
        direction=txn.direction, amount=txn.amount,
        currency_code=txn.currency_code,
        receipt_no=txn.receipt_no, notes=txn.notes,
        created_at=txn.created_at,
    )
