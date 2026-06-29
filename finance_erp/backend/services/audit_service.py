from sqlalchemy.orm import Session
from ..models.audit import AuditLog
from ..models.auth import User


def log_audit(
    db: Session,
    user: User,
    action: str,
    resource: str,
    resource_id: int = None,
    details: dict = None,
):
    log = AuditLog(
        user_id=user.id,
        username=user.username,
        action=action,
        resource=resource,
        resource_id=resource_id,
        details=details,
    )
    db.add(log)
    db.commit()
