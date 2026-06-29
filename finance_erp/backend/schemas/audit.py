from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime


class AuditLogOut(BaseModel):
    id: int
    timestamp: Optional[datetime] = None
    user_id: Optional[int] = None
    username: Optional[str] = None
    action: str
    resource: str
    resource_id: Optional[int] = None
    details: Optional[Any] = None
    ip_address: Optional[str] = None

    class Config:
        from_attributes = True
