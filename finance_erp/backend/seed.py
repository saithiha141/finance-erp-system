import logging
from sqlalchemy.orm import Session
from .models.auth import User, Role, Permission
from .models.ledger import Account, AccountType, AccountCategory
from .models.ap_ar import TaxRate, TaxType
from .services.auth_service import hash_password

logger = logging.getLogger(__name__)


def seed_database(db: Session):
    existing_admin = db.query(User).filter(User.username == "admin").first()
    if existing_admin:
        logger.info("Database already seeded, skipping")
        return

    logger.info("Seeding database...")

    perms_data = [
        ("user_view", "View Users", "auth"),
        ("user_create", "Create Users", "auth"),
        ("user_edit", "Edit Users", "auth"),
        ("user_delete", "Delete Users", "auth"),
        ("role_view", "View Roles", "auth"),
        ("role_manage", "Manage Roles", "auth"),
        ("account_view", "View Accounts", "ledger"),
        ("account_create", "Create Accounts", "ledger"),
        ("account_edit", "Edit Accounts", "ledger"),
        ("journal_view", "View Journal Entries", "ledger"),
        ("journal_create", "Create Journal Entries", "ledger"),
        ("journal_post", "Post Journal Entries", "ledger"),
        ("vendor_view", "View Vendors", "ap_ar"),
        ("vendor_create", "Create Vendors", "ap_ar"),
        ("vendor_edit", "Edit Vendors", "ap_ar"),
        ("customer_view", "View Customers", "ap_ar"),
        ("customer_create", "Create Customers", "ap_ar"),
        ("customer_edit", "Edit Customers", "ap_ar"),
        ("invoice_view", "View Invoices", "ap_ar"),
        ("invoice_create", "Create Invoices", "ap_ar"),
        ("payment_create", "Create Payments", "ap_ar"),
        ("bank_view", "View Bank Accounts", "cash"),
        ("bank_manage", "Manage Bank Accounts", "cash"),
        ("petty_cash_view", "View Petty Cash", "cash"),
        ("petty_cash_manage", "Manage Petty Cash", "cash"),
        ("report_view", "View Reports", "reports"),
    ]

    permissions = {}
    for code, name, module in perms_data:
        perm = Permission(code=code, name=name, module=module)
        db.add(perm)
        permissions[code] = perm
    db.flush()

    admin_role = Role(name="Admin", description="System administrator with full access", is_system=True)
    admin_role.permissions = list(permissions.values())
    db.add(admin_role)

    accountant_role = Role(name="Accountant", description="Accounting staff", is_system=True)
    accountant_perms = [p for c, p in permissions.items() if c in (
        "account_view", "account_create", "account_edit",
        "journal_view", "journal_create", "journal_post",
        "vendor_view", "vendor_create", "vendor_edit",
        "customer_view", "customer_create", "customer_edit",
        "invoice_view", "invoice_create", "payment_create",
        "bank_view", "petty_cash_view", "petty_cash_manage",
        "report_view",
    )]
    accountant_role.permissions = accountant_perms
    db.add(accountant_role)

    viewer_role = Role(name="Viewer", description="Read-only access", is_system=True)
    viewer_perms = [p for c, p in permissions.items() if c in (
        "account_view", "journal_view", "vendor_view",
        "customer_view", "invoice_view", "bank_view",
        "petty_cash_view", "report_view", "user_view",
    )]
    viewer_role.permissions = viewer_perms
    db.add(viewer_role)
    db.flush()

    admin_user = User(
        username="admin",
        email="admin@erp.local",
        hashed_password=hash_password("admin123"),
        full_name="System Administrator",
        role_id=admin_role.id,
        is_active=True,
    )
    db.add(admin_user)

    accountant_user = User(
        username="accountant",
        email="accountant@erp.local",
        hashed_password=hash_password("acc123"),
        full_name="Senior Accountant",
        role_id=accountant_role.id,
        is_active=True,
    )
    db.add(accountant_user)
    db.flush()

    accounts_data = [
        ("1001", "Cash on Hand", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1002", "Cash at Bank", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1003", "Petty Cash", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1010", "Accounts Receivable", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1100", "Inventory", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1200", "Prepaid Expenses", AccountType.ASSET, AccountCategory.CURRENT_ASSET),
        ("1500", "Fixed Assets", AccountType.ASSET, AccountCategory.NON_CURRENT_ASSET),
        ("1510", "Accumulated Depreciation", AccountType.ASSET, AccountCategory.NON_CURRENT_ASSET),
        ("2001", "Accounts Payable", AccountType.LIABILITY, AccountCategory.CURRENT_LIABILITY),
        ("2010", "Accrued Expenses", AccountType.LIABILITY, AccountCategory.CURRENT_LIABILITY),
        ("2100", "Tax Payable", AccountType.LIABILITY, AccountCategory.CURRENT_LIABILITY),
        ("2500", "Long-term Loans", AccountType.LIABILITY, AccountCategory.NON_CURRENT_LIABILITY),
        ("3001", "Owner's Capital", AccountType.EQUITY, AccountCategory.OWNERS_EQUITY),
        ("3010", "Retained Earnings", AccountType.EQUITY, AccountCategory.OWNERS_EQUITY),
        ("4001", "Sales Revenue", AccountType.REVENUE, AccountCategory.OPERATING_REVENUE),
        ("4010", "Service Revenue", AccountType.REVENUE, AccountCategory.OPERATING_REVENUE),
        ("4020", "Other Income", AccountType.REVENUE, AccountCategory.OTHER_REVENUE),
        ("5001", "Cost of Goods Sold", AccountType.EXPENSE, AccountCategory.OPERATING_EXPENSE),
        ("5100", "Salaries & Wages", AccountType.EXPENSE, AccountCategory.OPERATING_EXPENSE),
        ("5200", "Rent Expense", AccountType.EXPENSE, AccountCategory.ADMIN_EXPENSE),
        ("5300", "Utilities", AccountType.EXPENSE, AccountCategory.ADMIN_EXPENSE),
        ("5400", "Office Supplies", AccountType.EXPENSE, AccountCategory.ADMIN_EXPENSE),
        ("5500", "Depreciation", AccountType.EXPENSE, AccountCategory.OPERATING_EXPENSE),
        ("5600", "Tax Expense", AccountType.EXPENSE, AccountCategory.OTHER_EXPENSE),
        ("5700", "Miscellaneous", AccountType.EXPENSE, AccountCategory.OTHER_EXPENSE),
    ]

    for code, name, atype, acat in accounts_data:
        acc = Account(code=code, name=name, type=atype, category=acat, currency_code="MMK")
        db.add(acc)
    db.flush()

    tax_data = [
        ("VAT 5%", 5.0, TaxType.VAT),
        ("VAT 10%", 10.0, TaxType.VAT),
        ("Sales Tax 5%", 5.0, TaxType.SALES),
        ("Withholding 1%", 1.0, TaxType.WITHHOLDING),
        ("Withholding 2%", 2.0, TaxType.WITHHOLDING),
    ]
    for name, rate, ttype in tax_data:
        if not db.query(TaxRate).filter(TaxRate.name == name).first():
            db.add(TaxRate(name=name, rate=rate, tax_type=ttype))
    db.flush()

    db.commit()
