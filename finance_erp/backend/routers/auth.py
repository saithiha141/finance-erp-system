from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from ..models.auth import User, Role, Permission
from ..models.audit import AuditLog
from ..schemas.auth import (
    LoginRequest, TokenResponse, UserCreate, UserUpdate, UserOut,
    RoleCreate, RoleOut, PermissionOut,
)
from ..schemas.audit import AuditLogOut
from ..services.auth_service import (
    hash_password, verify_password, create_access_token, get_current_user,
)
from ..services.audit_service import log_audit

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="User is inactive")
    access_token = create_access_token(data={"sub": user.id, "username": user.username})
    return TokenResponse(
        access_token=access_token,
        user=UserOut(
            id=user.id, username=user.username, email=user.email,
            full_name=user.full_name, is_active=user.is_active,
            role_id=user.role_id, role_name=user.role.name if user.role else None,
        ),
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut(
        id=current_user.id, username=current_user.username, email=current_user.email,
        full_name=current_user.full_name, is_active=current_user.is_active,
        role_id=current_user.role_id, role_name=current_user.role.name if current_user.role else None,
    )


@router.get("/users", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    users = db.query(User).all()
    return [UserOut(
        id=u.id, username=u.username, email=u.email,
        full_name=u.full_name, is_active=u.is_active,
        role_id=u.role_id, role_name=u.role.name if u.role else None,
        created_at=u.created_at,
    ) for u in users]


@router.post("/users", response_model=UserOut)
def create_user(data: UserCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already exists")
    user = User(
        username=data.username, email=data.email,
        hashed_password=hash_password(data.password),
        full_name=data.full_name, role_id=data.role_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    log_audit(db, current_user, "create", "user", user.id, {"username": data.username})
    return UserOut(
        id=user.id, username=user.username, email=user.email,
        full_name=user.full_name, is_active=user.is_active,
        role_id=user.role_id, role_name=user.role.name if user.role else None,
        created_at=user.created_at,
    )


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin and current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Only admins can edit other users")
    changes = {}
    if data.email is not None:
        changes["email"] = data.email
        user.email = data.email
    if data.full_name is not None:
        changes["full_name"] = data.full_name
        user.full_name = data.full_name
    if data.password is not None:
        changes["password"] = "changed"
        user.hashed_password = hash_password(data.password)
    if data.is_active is not None:
        if not is_admin:
            raise HTTPException(status_code=403, detail="Only admins can change active status")
        changes["is_active"] = data.is_active
        user.is_active = data.is_active
    if data.role_id is not None:
        if not is_admin:
            raise HTTPException(status_code=403, detail="Only admins can change role")
        changes["role_id"] = data.role_id
        user.role_id = data.role_id
    db.commit()
    db.refresh(user)
    if changes:
        log_audit(db, current_user, "update", "user", user.id, changes)
    return UserOut(
        id=user.id, username=user.username, email=user.email,
        full_name=user.full_name, is_active=user.is_active,
        role_id=user.role_id, role_name=user.role.name if user.role else None,
        created_at=user.created_at,
    )


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    is_admin = current_user.role and current_user.role.name == "Admin"
    if not is_admin:
        raise HTTPException(status_code=403, detail="Only admins can delete users")
    if current_user.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    log_audit(db, current_user, "delete", "user", user_id, {"username": user.username})
    db.delete(user)
    db.commit()
    return {"message": "User deleted", "id": user_id}


@router.get("/roles", response_model=List[RoleOut])
def list_roles(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Role).all()


@router.post("/roles", response_model=RoleOut)
def create_role(data: RoleCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    role = Role(name=data.name, description=data.description)
    if data.permission_ids:
        perms = db.query(Permission).filter(Permission.id.in_(data.permission_ids)).all()
        role.permissions = perms
    db.add(role)
    db.commit()
    db.refresh(role)
    log_audit(db, current_user, "create", "role", role.id, {"name": data.name})
    return role


@router.get("/permissions", response_model=List[PermissionOut])
def list_permissions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Permission).all()


@router.get("/audit-logs", response_model=List[AuditLogOut])
def list_audit_logs(
    skip: int = 0, limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).offset(skip).limit(limit).all()
