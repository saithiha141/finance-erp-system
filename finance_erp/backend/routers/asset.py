from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from ..database import get_db
from ..models.auth import User
from ..models.ledger import Account, JournalEntry, JournalLine, VoucherType
from ..models.asset import FixedAsset
from ..schemas.asset import FixedAssetCreate, FixedAssetOut
from ..services.auth_service import get_current_user
from ..services.ledger_service import get_next_voucher_no
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/fixed-assets", tags=["fixed-assets"])


@router.get("", response_model=List[FixedAssetOut])
def list_assets(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    assets = db.query(FixedAsset).all()
    result = []
    for asset in assets:
        result.append(FixedAssetOut(
            id=asset.id,
            name=asset.name,
            code=asset.code,
            purchase_date=asset.purchase_date,
            purchase_cost=asset.purchase_cost,
            salvage_value=asset.salvage_value,
            useful_life_years=asset.useful_life_years,
            accumulated_depreciation=asset.accumulated_depreciation,
            asset_account_id=asset.asset_account_id,
            depreciation_expense_account_id=asset.depreciation_expense_account_id,
            is_fully_depreciated=asset.is_fully_depreciated,
            created_at=asset.created_at,
            asset_account_name=asset.asset_account.name if asset.asset_account else None,
            asset_account_code=asset.asset_account.code if asset.asset_account else None,
            depreciation_expense_account_name=asset.depreciation_expense_account.name if asset.depreciation_expense_account else None,
            depreciation_expense_account_code=asset.depreciation_expense_account.code if asset.depreciation_expense_account else None,
        ))
    return result


@router.post("", response_model=FixedAssetOut)
def create_asset(data: FixedAssetCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(FixedAsset).filter(FixedAsset.code == data.code.upper()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Fixed Asset code already exists")
    
    asset_acc = db.query(Account).filter(Account.id == data.asset_account_id).first()
    dep_acc = db.query(Account).filter(Account.id == data.depreciation_expense_account_id).first()
    
    if not asset_acc or not dep_acc:
        raise HTTPException(status_code=400, detail="Invalid asset or depreciation expense accounts")

    asset = FixedAsset(
        name=data.name,
        code=data.code.upper(),
        purchase_date=data.purchase_date,
        purchase_cost=data.purchase_cost,
        salvage_value=data.salvage_value,
        useful_life_years=data.useful_life_years,
        asset_account_id=data.asset_account_id,
        depreciation_expense_account_id=data.depreciation_expense_account_id,
        accumulated_depreciation=0.0,
        is_fully_depreciated=False,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    log_audit(db, current_user, "create", "fixed_asset", asset.id, {"code": asset.code, "cost": asset.purchase_cost})
    
    return FixedAssetOut(
        id=asset.id,
        name=asset.name,
        code=asset.code,
        purchase_date=asset.purchase_date,
        purchase_cost=asset.purchase_cost,
        salvage_value=asset.salvage_value,
        useful_life_years=asset.useful_life_years,
        accumulated_depreciation=asset.accumulated_depreciation,
        asset_account_id=asset.asset_account_id,
        depreciation_expense_account_id=asset.depreciation_expense_account_id,
        is_fully_depreciated=asset.is_fully_depreciated,
        created_at=asset.created_at,
        asset_account_name=asset_acc.name,
        asset_account_code=asset_acc.code,
        depreciation_expense_account_name=dep_acc.name,
        depreciation_expense_account_code=dep_acc.code,
    )


@router.put("/{asset_id}", response_model=FixedAssetOut)
def update_asset(asset_id: int, data: FixedAssetCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    asset = db.query(FixedAsset).filter(FixedAsset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Fixed Asset not found")

    asset_acc = db.query(Account).filter(Account.id == data.asset_account_id).first()
    dep_acc = db.query(Account).filter(Account.id == data.depreciation_expense_account_id).first()
    if not asset_acc or not dep_acc:
        raise HTTPException(status_code=400, detail="Invalid asset or depreciation expense accounts")

    asset.name = data.name
    asset.code = data.code.upper()
    asset.purchase_date = data.purchase_date
    asset.purchase_cost = data.purchase_cost
    asset.salvage_value = data.salvage_value
    asset.useful_life_years = data.useful_life_years
    asset.asset_account_id = data.asset_account_id
    asset.depreciation_expense_account_id = data.depreciation_expense_account_id

    # Check if fully depreciated
    max_depreciable = asset.purchase_cost - asset.salvage_value
    if asset.accumulated_depreciation >= max_depreciable:
        asset.is_fully_depreciated = True
    else:
        asset.is_fully_depreciated = False

    db.commit()
    db.refresh(asset)
    log_audit(db, current_user, "update", "fixed_asset", asset_id, {"code": asset.code, "cost": asset.purchase_cost})
    
    return FixedAssetOut(
        id=asset.id,
        name=asset.name,
        code=asset.code,
        purchase_date=asset.purchase_date,
        purchase_cost=asset.purchase_cost,
        salvage_value=asset.salvage_value,
        useful_life_years=asset.useful_life_years,
        accumulated_depreciation=asset.accumulated_depreciation,
        asset_account_id=asset.asset_account_id,
        depreciation_expense_account_id=asset.depreciation_expense_account_id,
        is_fully_depreciated=asset.is_fully_depreciated,
        created_at=asset.created_at,
        asset_account_name=asset_acc.name,
        asset_account_code=asset_acc.code,
        depreciation_expense_account_name=dep_acc.name,
        depreciation_expense_account_code=dep_acc.code,
    )


@router.delete("/{asset_id}")
def delete_asset(asset_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    asset = db.query(FixedAsset).filter(FixedAsset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Fixed Asset not found")

    if asset.accumulated_depreciation > 0:
        raise HTTPException(status_code=400, detail="Cannot delete an asset that has accumulated depreciation entries")

    log_audit(db, current_user, "delete", "fixed_asset", asset_id, {"code": asset.code})
    db.delete(asset)
    db.commit()
    return {"message": "Fixed Asset deleted", "id": asset_id}


@router.post("/depreciate")
def spawn_depreciation(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    assets = db.query(FixedAsset).filter(FixedAsset.is_fully_depreciated == False).all()
    if not assets:
        return {"message": "No assets found that require depreciation.", "spawned": 0}

    spawned_count = 0
    accumulated_depreciation_account = db.query(Account).filter(Account.code == "1510").first()

    for asset in assets:
        max_depreciable = asset.purchase_cost - asset.salvage_value
        remaining_depreciable = max_depreciable - asset.accumulated_depreciation

        if remaining_depreciable <= 0.001:
            asset.is_fully_depreciated = True
            continue

        # Monthly straight-line: Cost - Salvage / (years * 12)
        monthly_depreciation = max_depreciable / (asset.useful_life_years * 12)
        depreciation_amount = round(min(monthly_depreciation, remaining_depreciable), 2)

        if depreciation_amount <= 0:
            asset.is_fully_depreciated = True
            continue

        # Target credit account: 1510 Accumulated Depreciation (from seed) or the asset account
        credit_account_id = accumulated_depreciation_account.id if accumulated_depreciation_account else asset.asset_account_id

        # Generate double-entry journal (Unposted, entering the Maker-Checker Approvals Queue)
        voucher_no = get_next_voucher_no(db, VoucherType.JV)
        
        entry = JournalEntry(
            voucher_no=voucher_no,
            voucher_type=VoucherType.JV,
            date=date.today(),
            description=f"Monthly straight-line depreciation spawner: {asset.name} ({asset.code})",
            created_by=current_user.id,
            is_posted=False, # Enforce Maker-Checker workflow
        )

        # Debit: Depreciation Expense
        entry.lines.append(JournalLine(
            account_id=asset.depreciation_expense_account_id,
            description=f"Depreciation expense - {asset.name}",
            debit=depreciation_amount,
            credit=0.0,
        ))

        # Credit: Contra-Asset / Accumulated Depreciation
        entry.lines.append(JournalLine(
            account_id=credit_account_id,
            description=f"Accumulated depreciation credit - {asset.name}",
            debit=0.0,
            credit=depreciation_amount,
        ))

        db.add(entry)
        
        # Update asset record details
        asset.accumulated_depreciation = round(asset.accumulated_depreciation + depreciation_amount, 2)
        if asset.accumulated_depreciation >= max_depreciable - 0.01:
            asset.is_fully_depreciated = True

        spawned_count += 1

    db.commit()
    log_audit(db, current_user, "depreciate", "fixed_assets", 0, {"assets_processed": spawned_count})
    return {"message": f"Successfully spawned {spawned_count} depreciation journal entries into approvals queue.", "spawned": spawned_count}
