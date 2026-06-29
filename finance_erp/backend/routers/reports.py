from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.ap_ar import Invoice, TransactionType, InvoiceStatus
from ..services.auth_service import get_current_user
from ..services.report_service import (
    build_balance_sheet, build_profit_loss, build_cash_flow, build_trial_balance,
    build_dashboard_trends,
)
from ..services.export_service import EXPORT_HANDLERS

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/dashboard-trends")
def dashboard_trends(
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return build_dashboard_trends(db, branch_id)


@router.get("/aging")
def aging_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    invoices = db.query(Invoice).filter(
        Invoice.balance > 0,
        Invoice.status != InvoiceStatus.CANCELLED
    ).all()
    
    today = date.today()
    ar_map = {}
    ap_map = {}
    
    for inv in invoices:
        days = (today - inv.date).days
        if days <= 30:
            bucket = "b_0_30"
        elif days <= 60:
            bucket = "b_31_60"
        elif days <= 90:
            bucket = "b_61_90"
        else:
            bucket = "b_90_plus"
            
        balance = inv.balance
        
        if inv.transaction_type == TransactionType.RECEIVABLE:
            cust_id = inv.customer_id
            if cust_id:
                if cust_id not in ar_map:
                    ar_map[cust_id] = {
                        "id": cust_id,
                        "code": inv.customer.code if inv.customer else "CUST-UNKNOWN",
                        "name": inv.customer.name if inv.customer else "Unknown Customer",
                        "total": 0.0,
                        "b_0_30": 0.0,
                        "b_31_60": 0.0,
                        "b_61_90": 0.0,
                        "b_90_plus": 0.0
                    }
                ar_map[cust_id]["total"] += balance
                ar_map[cust_id][bucket] += balance
        elif inv.transaction_type == TransactionType.PAYABLE:
            vend_id = inv.vendor_id
            if vend_id:
                if vend_id not in ap_map:
                    ap_map[vend_id] = {
                        "id": vend_id,
                        "code": inv.vendor.code if inv.vendor else "VEND-UNKNOWN",
                        "name": inv.vendor.name if inv.vendor else "Unknown Vendor",
                        "total": 0.0,
                        "b_0_30": 0.0,
                        "b_31_60": 0.0,
                        "b_61_90": 0.0,
                        "b_90_plus": 0.0
                    }
                ap_map[vend_id]["total"] += balance
                ap_map[vend_id][bucket] += balance

    for item in ar_map.values():
        item["total"] = round(item["total"], 2)
        item["b_0_30"] = round(item["b_0_30"], 2)
        item["b_31_60"] = round(item["b_31_60"], 2)
        item["b_61_90"] = round(item["b_61_90"], 2)
        item["b_90_plus"] = round(item["b_90_plus"], 2)
        
    for item in ap_map.values():
        item["total"] = round(item["total"], 2)
        item["b_0_30"] = round(item["b_0_30"], 2)
        item["b_31_60"] = round(item["b_31_60"], 2)
        item["b_61_90"] = round(item["b_61_90"], 2)
        item["b_90_plus"] = round(item["b_90_plus"], 2)
        
    return {
        "ar": list(ar_map.values()),
        "ap": list(ap_map.values())
    }




@router.get("/balance-sheet")
def balance_sheet(
    as_of_date: date = Query(default_factory=date.today),
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return build_balance_sheet(db, as_of_date, branch_id)


@router.get("/profit-loss")
def profit_loss(
    start_date: date = Query(...),
    end_date: date = Query(...),
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return build_profit_loss(db, start_date, end_date, branch_id)


@router.get("/cash-flow")
def cash_flow(
    start_date: date = Query(...),
    end_date: date = Query(...),
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return build_cash_flow(db, start_date, end_date, branch_id)


@router.get("/trial-balance")
def trial_balance(
    as_of_date: date = Query(default_factory=date.today),
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return build_trial_balance(db, as_of_date, branch_id)


@router.get("/export/{report_type}")
def export_report(
    report_type: str,
    format: str = Query(...),
    as_of_date: date = Query(default=None),
    start_date: date = Query(default=None),
    end_date: date = Query(default=None),
    branch_id: int = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if format not in ("xlsx", "pdf"):
        raise HTTPException(status_code=400, detail="Format must be 'xlsx' or 'pdf'")

    handler = EXPORT_HANDLERS.get(report_type)
    if not handler:
        raise HTTPException(status_code=404, detail=f"Unknown report type: {report_type}")

    if report_type in ("balance-sheet", "trial-balance"):
        if as_of_date is None:
            as_of_date = date.today()
        data = build_balance_sheet(db, as_of_date, branch_id) if report_type == "balance-sheet" else build_trial_balance(db, as_of_date, branch_id)
    else:
        if start_date is None or end_date is None:
            raise HTTPException(status_code=400, detail="start_date and end_date are required")
        if report_type == "profit-loss":
            data = build_profit_loss(db, start_date, end_date, branch_id)
        else:
            data = build_cash_flow(db, start_date, end_date, branch_id)

    content_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" if format == "xlsx" else "application/pdf"
    filename = f"{report_type}_{data.get('as_of_date') or data.get('start_date', date.today().isoformat())}.{format}"

    buf = handler(data, format)
    return StreamingResponse(buf, media_type=content_type, headers={"Content-Disposition": f"attachment; filename={filename}"})
