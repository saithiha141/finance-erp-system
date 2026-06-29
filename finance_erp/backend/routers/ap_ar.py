from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.ap_ar import Vendor, Customer, Invoice, Payment, InvoiceStatus, TransactionType, TaxRate
from ..schemas.ap_ar import (
    VendorCreate, VendorUpdate, VendorOut,
    CustomerCreate, CustomerUpdate, CustomerOut,
    InvoiceCreate, InvoiceUpdate, InvoiceOut, PaymentCreate, PaymentOut,
)
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api", tags=["ap_ar"])


@router.get("/vendors", response_model=List[VendorOut])
def list_vendors(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Vendor).order_by(Vendor.name).all()


@router.post("/vendors", response_model=VendorOut)
def create_vendor(data: VendorCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(Vendor).filter(Vendor.code == data.code).first():
        raise HTTPException(status_code=400, detail="Vendor code already exists")
    v = Vendor(**data.model_dump())
    db.add(v)
    db.commit()
    db.refresh(v)
    log_audit(db, current_user, "create", "vendor", v.id, {"code": data.code, "name": data.name})
    return v


@router.put("/vendors/{vendor_id}", response_model=VendorOut)
def update_vendor(vendor_id: int, data: VendorUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    v = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vendor not found")
    changes = {}
    for key, val in data.model_dump(exclude_none=True).items():
        setattr(v, key, val)
        changes[key] = val
    db.commit()
    db.refresh(v)
    if changes:
        log_audit(db, current_user, "update", "vendor", vendor_id, changes)
    return v


@router.get("/customers", response_model=List[CustomerOut])
def list_customers(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Customer).order_by(Customer.name).all()


@router.post("/customers", response_model=CustomerOut)
def create_customer(data: CustomerCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(Customer).filter(Customer.code == data.code).first():
        raise HTTPException(status_code=400, detail="Customer code already exists")
    c = Customer(**data.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    log_audit(db, current_user, "create", "customer", c.id, {"code": data.code, "name": data.name})
    return c


@router.put("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    c = db.query(Customer).filter(Customer.id == customer_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found")
    changes = {}
    for key, val in data.model_dump(exclude_none=True).items():
        setattr(c, key, val)
        changes[key] = val
    db.commit()
    db.refresh(c)
    if changes:
        log_audit(db, current_user, "update", "customer", customer_id, changes)
    return c


@router.get("/invoices", response_model=List[InvoiceOut])
def list_invoices(
    transaction_type: TransactionType = None,
    status: InvoiceStatus = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Invoice)
    if transaction_type:
        q = q.filter(Invoice.transaction_type == transaction_type)
    if status:
        q = q.filter(Invoice.status == status)
    invoices = q.order_by(Invoice.date.desc()).all()
    result = []
    for inv in invoices:
        tr = inv.tax_rate
        result.append(InvoiceOut(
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
    return result


@router.post("/invoices", response_model=InvoiceOut)
def create_invoice(data: InvoiceCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(Invoice).filter(Invoice.invoice_no == data.invoice_no).first():
        raise HTTPException(status_code=400, detail="Invoice no already exists")
    tax_amount = 0.0
    if data.tax_rate_id:
        tr = db.query(TaxRate).filter(TaxRate.id == data.tax_rate_id).first()
        if tr:
            tax_amount = round(data.amount * tr.rate / 100, 2)
    inv = Invoice(
        **data.model_dump(exclude={"tax_rate_id"}), tax_rate_id=data.tax_rate_id,
        tax_amount=tax_amount, paid_amount=0, balance=data.amount + tax_amount,
        status=InvoiceStatus.PENDING, created_by=current_user.id,
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    tr = inv.tax_rate
    log_audit(db, current_user, "create", "invoice", inv.id, {"invoice_no": data.invoice_no, "amount": data.amount, "tax": tax_amount})
    return InvoiceOut(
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
    )


@router.put("/invoices/{invoice_id}", response_model=InvoiceOut)
def update_invoice(invoice_id: int, data: InvoiceUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only admins can edit invoices")
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status not in (InvoiceStatus.PENDING, InvoiceStatus.DRAFT):
        raise HTTPException(status_code=400, detail="Can only edit pending or draft invoices")
    changes = {}
    if data.invoice_no is not None:
        changes["invoice_no"] = data.invoice_no
        inv.invoice_no = data.invoice_no
    if data.vendor_id is not None:
        changes["vendor_id"] = data.vendor_id
        inv.vendor_id = data.vendor_id
    if data.customer_id is not None:
        changes["customer_id"] = data.customer_id
        inv.customer_id = data.customer_id
    if data.tax_rate_id is not None:
        changes["tax_rate_id"] = data.tax_rate_id
        inv.tax_rate_id = data.tax_rate_id
    if data.date is not None:
        changes["date"] = str(data.date)
        inv.date = data.date
    if data.due_date is not None:
        changes["due_date"] = str(data.due_date)
        inv.due_date = data.due_date
    if data.amount is not None:
        changes["amount"] = data.amount
        inv.amount = data.amount
        tr = inv.tax_rate
        if tr:
            inv.tax_amount = round(data.amount * tr.rate / 100, 2)
        inv.balance = inv.amount + inv.tax_amount - inv.paid_amount
    if data.currency_code is not None:
        changes["currency_code"] = data.currency_code
        inv.currency_code = data.currency_code
    if data.description is not None:
        changes["description"] = data.description
        inv.description = data.description
    db.commit()
    db.refresh(inv)
    if changes:
        log_audit(db, current_user, "update", "invoice", invoice_id, changes)
    tr = inv.tax_rate
    return InvoiceOut(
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
    )


@router.delete("/invoices/{invoice_id}")
def delete_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only admins can delete invoices")
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if inv.status not in (InvoiceStatus.PENDING, InvoiceStatus.DRAFT):
        raise HTTPException(status_code=400, detail="Can only delete pending or draft invoices")
    log_audit(db, current_user, "delete", "invoice", invoice_id, {"invoice_no": inv.invoice_no})
    db.delete(inv)
    db.commit()
    return {"message": "Invoice deleted", "id": invoice_id}


@router.post("/payments", response_model=PaymentOut)
def create_payment(data: PaymentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    inv = db.query(Invoice).filter(Invoice.id == data.invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if data.amount > inv.balance:
        raise HTTPException(status_code=400, detail="Payment exceeds balance")

    today = date.today()
    count = db.query(Payment).filter(Payment.payment_no.like(f"PAY-{today.strftime('%Y%m')}%")).count() + 1
    payment_no = f"PAY-{today.strftime('%Y%m')}-{count:04d}"

    payment = Payment(
        payment_no=payment_no, invoice_id=data.invoice_id,
        amount=data.amount, payment_date=data.payment_date,
        payment_method=data.payment_method, reference=data.reference,
        notes=data.notes, created_by=current_user.id,
    )
    inv.paid_amount += data.amount
    inv.balance -= data.amount
    if inv.balance <= 0:
        inv.status = InvoiceStatus.PAID

    db.add(payment)
    db.commit()
    db.refresh(payment)
    log_audit(db, current_user, "create", "payment", payment.id, {
        "payment_no": payment_no, "invoice_id": data.invoice_id, "amount": data.amount,
    })
    return PaymentOut(
        id=payment.id, payment_no=payment.payment_no,
        invoice_id=payment.invoice_id, amount=payment.amount,
        payment_date=payment.payment_date,
        payment_method=payment.payment_method,
        reference=payment.reference, notes=payment.notes,
        created_at=payment.created_at,
    )


@router.get("/payments", response_model=List[PaymentOut])
def list_payments(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Payment).order_by(Payment.payment_date.desc()).all()
