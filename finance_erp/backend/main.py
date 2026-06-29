import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from .database import engine, Base, SessionLocal
from .routers import auth, ledger, ap_ar, cash, reports, tax, budget, currency, recurring, branch, approvals, asset
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    except Exception as e:
        print(f"[SEED ERROR] {e}")
    finally:
        db.close()
    yield


app = FastAPI(
    title="Finance ERP System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(ledger.router)
app.include_router(ap_ar.router)
app.include_router(cash.router)
app.include_router(reports.router)
app.include_router(tax.router)
app.include_router(budget.router)
app.include_router(currency.router)
app.include_router(recurring.router)
app.include_router(branch.router)
app.include_router(approvals.router)
app.include_router(asset.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


def main():
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=False)


if __name__ == "__main__":
    main()
