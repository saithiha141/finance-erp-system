# 📊 Finance ERP System

A modern, comprehensive, and responsive enterprise resource planning (ERP) system designed for managing multi-branch corporate finance. Features a React-based frontend and a FastAPI backend with auto-seeding SQLite database storage.

---

## 🌟 Key Features

*   **🔒 Authentication & Security:** Role-based access control with secure token authentication and audit logs.
*   **📂 General Ledger:** Full Chart of Accounts management and manual/automatic Journal Entries.
*   **🧾 Accounts Payable & Receivable:** Invoice generation, customer/vendor management, and voucher tracking.
*   **💰 Cash Management:** Petty cash tracking and multi-account Bank Reconciliation.
*   **📈 Budgeting & Forecasting:** Configure fiscal budgets, track variances, and monitor financial health.
*   **🌍 Multi-Currency & Branches:** Operational support for multiple business branches and currency conversions.
*   **🏢 Fixed Assets:** Track company assets and run automated depreciation schedules.
*   **📋 Approvals Workflow:** Integrated multi-tier approval system for journal entries and payments.
*   **📑 Reports & Filings:** Automatic tax calculations, rate definitions, and compliance filing records.

---

## 🛠️ Tech Stack

### Frontend
*   **React 18** with **TypeScript**
*   **Vite** (Build Tool)
*   **Tailwind CSS** (Modern Styling)
*   **Lucide React** (Consistent UI Iconography)
*   **React Router DOM** (Single Page App Routing)

### Backend
*   **FastAPI** (High-Performance Python Web Framework)
*   **SQLAlchemy** (Robust ORM for Database Management)
*   **SQLite** (Local Database with automatic schema migrations & database seeding)
*   **Uvicorn** (Asynchronous ASGI Web Server)

---

## 🚀 Getting Started

### Quick Start (Windows)
We provide a unified batch script to install dependencies, initialize the database, and spin up both servers with one double-click:

1. Double-click the **`run_erp.bat`** file in the root directory.
2. The script will:
    *   Create a Python virtual environment (`venv`) if it doesn't exist.
    *   Install Python backend requirements from `requirements.txt`.
    *   Install Node.js packages for the React frontend.
    *   Generate and seed the `erp_data.db` SQLite database with sample transactions and an admin user.
    *   Open your browser to the login page at `http://localhost:5173`.
3. Log in using the default demo credentials:
    *   **Username:** `admin`
    *   **Password:** `admin123`

---

## 📂 Project Structure

```text
├── finance_erp/
│   ├── backend/             # FastAPI Backend
│   │   ├── models/          # Database Models
│   │   ├── routers/         # API Endpoints
│   │   ├── schemas/         # Pydantic Schemas
│   │   ├── services/        # Business Logic
│   │   ├── main.py          # Application Entry Point
│   │   └── seed.py          # Database Seeding Logic
│   ├── frontend/            # React + TypeScript Frontend
│   │   ├── src/
│   │   │   ├── components/  # Layouts & Reusable UI Components
│   │   │   ├── pages/       # Dashboard, Reports, Ledgers, etc.
│   │   │   └── App.tsx      # Routing and App Shell
│   ├── check_db.py          # Pre-flight Database Verification
│   └── run_erp.bat          # Inner Server Start Script
├── run_erp.bat              # Root Launch Script
├── LICENSE                  # Custom CC-BY-NC-SA License terms
└── README.md                # This Documentation
```

---

## ⚖️ License

Distributed under a custom **Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)** license. 

1.  **Attribution:** Any redistribution or copy must preserve the developer attribution at the bottom of the login page: *"This system was designed and developed by Sai Thiha. | Contact: saithihasoe000@gmail.com"*.
2.  **Non-Commercial:** This software and its source code cannot be sold or used for commercial purposes or deployments.
3.  **Share-Alike:** Modifications must be shared openly under this same license.
