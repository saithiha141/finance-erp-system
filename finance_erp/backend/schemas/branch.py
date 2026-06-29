from pydantic import BaseModel
from datetime import datetime

class BranchBase(BaseModel):
    name: str
    code: str
    is_active: bool = True

class BranchCreate(BranchBase):
    pass

class BranchOut(BranchBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
