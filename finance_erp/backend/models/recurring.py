from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, Date
from sqlalchemy.sql import func
from ..database import Base

class RecurringTemplate(Base):
    __tablename__ = "recurring_templates"
    id = Column(Integer, primary_key=True, index=True)
    template_type = Column(String(30), nullable=False)  # "invoice" or "journal_entry"
    frequency = Column(String(30), nullable=False)      # "weekly", "monthly", "annually"
    next_run_date = Column(Date, nullable=False)
    last_run_date = Column(Date, nullable=True)
    payload = Column(Text, nullable=False)              # JSON payload
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
