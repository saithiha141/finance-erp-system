import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_URL = f"sqlite:///{BASE_DIR}/erp_data.db"
SECRET_KEY = "finance-erp-secret-key-change-in-production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480
DEFAULT_ADMIN_EMAIL = "admin@erp.local"
DEFAULT_ADMIN_PASSWORD = "admin123"
