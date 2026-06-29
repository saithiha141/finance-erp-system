from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models.auth import User
from ..models.branch import Branch
from ..schemas.branch import BranchCreate, BranchOut
from ..services.auth_service import get_current_user
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/branches", tags=["branches"])

@router.get("", response_model=List[BranchOut])
def list_branches(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    branches = db.query(Branch).order_by(Branch.code).all()
    # Auto-seed some default branches if empty
    if not branches:
        defaults = [
            ("Yangon Headquarters", "YGN"),
            ("Mandalay Subsidiary", "MDY"),
            ("Naypyidaw Branch", "NPT"),
        ]
        for name, code in defaults:
            db.add(Branch(name=name, code=code))
        db.commit()
        branches = db.query(Branch).order_by(Branch.code).all()
    return branches

@router.post("", response_model=BranchOut)
def create_branch(data: BranchCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Branch).filter(Branch.code == data.code.upper()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Branch code already exists")
    b = Branch(name=data.name, code=data.code.upper(), is_active=data.is_active)
    db.add(b)
    db.commit()
    db.refresh(b)
    log_audit(db, current_user, "create", "branch", b.id, {"code": b.code, "name": b.name})
    return b

@router.put("/{branch_id}", response_model=BranchOut)
def update_branch(branch_id: int, data: BranchCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    b = db.query(Branch).filter(Branch.id == branch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")
    b.name = data.name
    b.code = data.code.upper()
    b.is_active = data.is_active
    db.commit()
    db.refresh(b)
    log_audit(db, current_user, "update", "branch", branch_id, {"code": b.code, "name": b.name})
    return b

@router.delete("/{branch_id}")
def delete_branch(branch_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    b = db.query(Branch).filter(Branch.id == branch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")
    log_audit(db, current_user, "delete", "branch", branch_id)
    db.delete(b)
    db.commit()
    return {"message": "Branch deleted", "id": branch_id}
