from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models.ledger import Account, JournalLine, JournalEntry, AccountType, AccountCategory
from datetime import date

def build_balance_sheet(db: Session, as_of_date: date, branch_id: int = None) -> dict:
    accounts = db.query(Account).filter(
        Account.type.in_([AccountType.ASSET, AccountType.LIABILITY, AccountType.EQUITY]),
        Account.is_active == True,
    ).all()

    assets, liabilities, equity = [], [], []

    for acc in accounts:
        debit_q = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date <= as_of_date,
        )
        if branch_id:
            debit_q = debit_q.filter(JournalEntry.branch_id == branch_id)
        debit = debit_q.scalar()

        credit_q = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date <= as_of_date,
        )
        if branch_id:
            credit_q = credit_q.filter(JournalEntry.branch_id == branch_id)
        credit = credit_q.scalar()

        if acc.type == AccountType.ASSET:
            bal = (acc.opening_balance or 0) + debit - credit
            assets.append({"code": acc.code, "name": acc.name, "balance": bal, "category": acc.category.value})
        elif acc.type == AccountType.LIABILITY:
            bal = (acc.opening_balance or 0) + credit - debit
            liabilities.append({"code": acc.code, "name": acc.name, "balance": bal, "category": acc.category.value})
        else:
            bal = (acc.opening_balance or 0) + credit - debit
            equity.append({"code": acc.code, "name": acc.name, "balance": bal, "category": acc.category.value})

    return {
        "as_of_date": as_of_date.isoformat(),
        "assets": {"items": assets, "total": sum(a["balance"] for a in assets)},
        "liabilities": {"items": liabilities, "total": sum(l["balance"] for l in liabilities)},
        "equity": {"items": equity, "total": sum(e["balance"] for e in equity)},
    }

def build_profit_loss(db: Session, start_date: date, end_date: date, branch_id: int = None) -> dict:
    revenues = db.query(Account).filter(
        Account.type == AccountType.REVENUE, Account.is_active == True
    ).all()
    expenses = db.query(Account).filter(
        Account.type == AccountType.EXPENSE, Account.is_active == True
    ).all()

    revenue_items, expense_items = [], []

    for acc in revenues:
        credit_q = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_date,
            JournalEntry.date <= end_date,
        )
        if branch_id:
            credit_q = credit_q.filter(JournalEntry.branch_id == branch_id)
        credit = credit_q.scalar()

        debit_q = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_date,
            JournalEntry.date <= end_date,
        )
        if branch_id:
            debit_q = debit_q.filter(JournalEntry.branch_id == branch_id)
        debit = debit_q.scalar()

        revenue_items.append({"code": acc.code, "name": acc.name, "balance": credit - debit})

    for acc in expenses:
        debit_q = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_date,
            JournalEntry.date <= end_date,
        )
        if branch_id:
            debit_q = debit_q.filter(JournalEntry.branch_id == branch_id)
        debit = debit_q.scalar()

        credit_q = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_date,
            JournalEntry.date <= end_date,
        )
        if branch_id:
            credit_q = credit_q.filter(JournalEntry.branch_id == branch_id)
        credit = credit_q.scalar()

        expense_items.append({"code": acc.code, "name": acc.name, "balance": debit - credit})

    total_revenue = sum(r["balance"] for r in revenue_items)
    total_expense = sum(e["balance"] for e in expense_items)

    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "revenues": {"items": revenue_items, "total": total_revenue},
        "expenses": {"items": expense_items, "total": total_expense},
        "net_income": total_revenue - total_expense,
    }

def build_cash_flow(db: Session, start_date: date, end_date: date, branch_id: int = None) -> dict:
    cash_accounts = db.query(Account).filter(
        Account.code.in_(["1001", "1002", "1003"]),
        Account.is_active == True,
    ).all()

    cash_ids = [c.id for c in cash_accounts]

    inflows_q = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(
        JournalEntry
    ).filter(
        JournalLine.account_id.in_(cash_ids),
        JournalEntry.is_posted == True,
        JournalEntry.date >= start_date,
        JournalEntry.date <= end_date,
    )
    if branch_id:
        inflows_q = inflows_q.filter(JournalEntry.branch_id == branch_id)
    inflows = inflows_q.scalar()

    outflows_q = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(
        JournalEntry
    ).filter(
        JournalLine.account_id.in_(cash_ids),
        JournalEntry.is_posted == True,
        JournalEntry.date >= start_date,
        JournalEntry.date <= end_date,
    )
    if branch_id:
        outflows_q = outflows_q.filter(JournalEntry.branch_id == branch_id)
    outflows = outflows_q.scalar()

    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "total_inflows": inflows,
        "total_outflows": outflows,
        "net_cash_flow": inflows - outflows,
    }

def build_trial_balance(db: Session, as_of_date: date, branch_id: int = None) -> dict:
    accounts = db.query(Account).filter(Account.is_active == True).order_by(Account.code).all()
    items = []

    for acc in accounts:
        debit_q = db.query(func.coalesce(func.sum(JournalLine.debit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date <= as_of_date,
        )
        if branch_id:
            debit_q = debit_q.filter(JournalEntry.branch_id == branch_id)
        debit = debit_q.scalar()

        credit_q = db.query(func.coalesce(func.sum(JournalLine.credit), 0)).join(
            JournalEntry
        ).filter(
            JournalLine.account_id == acc.id,
            JournalEntry.is_posted == True,
            JournalEntry.date <= as_of_date,
        )
        if branch_id:
            credit_q = credit_q.filter(JournalEntry.branch_id == branch_id)
        credit = credit_q.scalar()

        opening = acc.opening_balance or 0
        if acc.type in (AccountType.ASSET, AccountType.EXPENSE):
            bal = opening + debit - credit
        else:
            bal = opening + credit - debit

        total_debit = debit + (opening if acc.type in (AccountType.ASSET, AccountType.EXPENSE) else 0)
        total_credit = credit + (opening if acc.type in (AccountType.LIABILITY, AccountType.EQUITY, AccountType.REVENUE) else 0)

        items.append({
            "code": acc.code,
            "name": acc.name,
            "type": acc.type.value,
            "debit": round(debit + (opening if acc.type in (AccountType.ASSET, AccountType.EXPENSE) else 0), 2),
            "credit": round(credit + (opening if acc.type in (AccountType.LIABILITY, AccountType.EQUITY, AccountType.REVENUE) else 0), 2),
            "balance": round(bal, 2),
        })

    return {
        "as_of_date": as_of_date.isoformat(),
        "items": items,
        "total_debit": round(sum(i["debit"] for i in items), 2),
        "total_credit": round(sum(i["credit"] for i in items), 2),
    }

def build_dashboard_trends(db: Session, branch_id: int = None) -> dict:
    import calendar
    today = date.today()
    trends = []
    
    current_year = today.year
    current_month = today.month
    
    for i in range(5, -1, -1):
        m = current_month - i
        y = current_year
        if m <= 0:
            m += 12
            y -= 1
        
        last_day = calendar.monthrange(y, m)[1]
        start_dt = date(y, m, 1)
        end_dt = date(y, m, last_day)
        
        revenue_q = db.query(
            func.coalesce(func.sum(JournalLine.credit - JournalLine.debit), 0)
        ).join(JournalEntry).join(Account).filter(
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_dt,
            JournalEntry.date <= end_dt,
            Account.type == AccountType.REVENUE
        )
        if branch_id:
            revenue_q = revenue_q.filter(JournalEntry.branch_id == branch_id)
        revenue_sum = revenue_q.scalar()
        
        expense_q = db.query(
            func.coalesce(func.sum(JournalLine.debit - JournalLine.credit), 0)
        ).join(JournalEntry).join(Account).filter(
            JournalEntry.is_posted == True,
            JournalEntry.date >= start_dt,
            JournalEntry.date <= end_dt,
            Account.type == AccountType.EXPENSE
        )
        if branch_id:
            expense_q = expense_q.filter(JournalEntry.branch_id == branch_id)
        expense_sum = expense_q.scalar()
        
        month_label = start_dt.strftime("%b %Y")
        trends.append({
            "month": month_label,
            "revenue": float(revenue_sum),
            "expenses": float(expense_sum)
        })
        
    year_start = date(today.year, 1, 1)
    
    expense_q = db.query(
        Account.category,
        func.coalesce(func.sum(JournalLine.debit - JournalLine.credit), 0)
    ).join(JournalLine, JournalLine.account_id == Account.id)\
     .join(JournalEntry, JournalLine.journal_entry_id == JournalEntry.id)\
     .filter(
         JournalEntry.is_posted == True,
         JournalEntry.date >= year_start,
         JournalEntry.date <= today,
         Account.type == AccountType.EXPENSE
     )
    if branch_id:
        expense_q = expense_q.filter(JournalEntry.branch_id == branch_id)
    expense_categories = expense_q.group_by(Account.category).all()
     
    categories_data = []
    for cat, total in expense_categories:
        if total > 0:
            categories_data.append({
                "category": cat.value if hasattr(cat, 'value') else str(cat),
                "amount": float(total)
            })
            
    if not categories_data:
        categories_data = [
            {"category": "Operating Expense", "amount": 0.0},
            {"category": "Admin Expense", "amount": 0.0},
            {"category": "Other Expense", "amount": 0.0}
        ]
        
    return {
        "trends": trends,
        "categories": categories_data
    }
