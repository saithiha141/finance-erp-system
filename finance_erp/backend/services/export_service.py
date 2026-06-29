import io
from datetime import date
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
from fpdf import FPDF


HEADER_FONT = Font(bold=True, size=11)
TITLE_FONT = Font(bold=True, size=14)
THIN_BORDER = Border(
    left=Side(style='thin'), right=Side(style='thin'),
    top=Side(style='thin'), bottom=Side(style='thin'),
)
HEADER_FILL = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
HEADER_FONT_WHITE = Font(bold=True, color="FFFFFF", size=11)


def _style_header(ws, row, cols):
    for c in range(1, cols + 1):
        cell = ws.cell(row=row, column=c)
        cell.font = HEADER_FONT_WHITE
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal="center")
        cell.border = THIN_BORDER


def _style_cell(cell, bold=False):
    cell.border = THIN_BORDER
    cell.font = Font(bold=bold)


def export_balance_sheet(data: dict, fmt: str) -> io.BytesIO:
    buf = io.BytesIO()
    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Balance Sheet"
        ws.cell(row=1, column=1, value=f"Balance Sheet as of {data['as_of_date']}").font = TITLE_FONT
        r = 3
        for section_key, section_label in [("assets", "Assets"), ("liabilities", "Liabilities"), ("equity", "Equity")]:
            ws.cell(row=r, column=1, value=section_label).font = HEADER_FONT
            r += 1
            ws.cell(row=r, column=1, value="Account")
            ws.cell(row=r, column=2, value="Balance")
            _style_header(ws, r, 2)
            r += 1
            for item in data[section_key]["items"]:
                ws.cell(row=r, column=1, value=item["name"])
                ws.cell(row=r, column=2, value=round(item["balance"], 2)).alignment = Alignment(horizontal="right")
                _style_cell(ws.cell(row=r, column=1))
                _style_cell(ws.cell(row=r, column=2))
                r += 1
            ws.cell(row=r, column=1, value=f"Total {section_label}").font = Font(bold=True)
            ws.cell(row=r, column=2, value=round(data[section_key]["total"], 2)).font = Font(bold=True)
            ws.cell(row=r, column=2).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=1).border = THIN_BORDER
            ws.cell(row=r, column=2).border = THIN_BORDER
            r += 2
        ws.column_dimensions['A'].width = 40
        ws.column_dimensions['B'].width = 20
        wb.save(buf)
    else:
        pdf = FPDF()
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, f"Balance Sheet as of {data['as_of_date']}", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(5)
        for section_key, section_label in [("assets", "Assets"), ("liabilities", "Liabilities"), ("equity", "Equity")]:
            pdf.set_font("Helvetica", "B", 12)
            pdf.cell(0, 8, section_label, new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", "B", 10)
            pdf.cell(90, 7, "Account", border=1)
            pdf.cell(30, 7, "Balance", border=1, align="C")
            pdf.ln()
            pdf.set_font("Helvetica", "", 10)
            for item in data[section_key]["items"]:
                pdf.cell(90, 7, item["name"], border=1)
                pdf.cell(30, 7, f"{item['balance']:,.2f}", border=1, align="R")
                pdf.ln()
            pdf.set_font("Helvetica", "B", 10)
            pdf.cell(90, 7, f"Total {section_label}", border=1)
            pdf.cell(30, 7, f"{data[section_key]['total']:,.2f}", border=1, align="R")
            pdf.ln()
            pdf.ln(3)
        buf.write(pdf.output())
    buf.seek(0)
    return buf


def export_profit_loss(data: dict, fmt: str) -> io.BytesIO:
    buf = io.BytesIO()
    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Profit & Loss"
        ws.cell(row=1, column=1, value=f"Profit & Loss: {data['start_date']} to {data['end_date']}").font = TITLE_FONT
        r = 3
        for section_key, section_label in [("revenues", "Revenue"), ("expenses", "Expenses")]:
            ws.cell(row=r, column=1, value=section_label).font = HEADER_FONT
            r += 1
            ws.cell(row=r, column=1, value="Account")
            ws.cell(row=r, column=2, value="Balance")
            _style_header(ws, r, 2)
            r += 1
            for item in data[section_key]["items"]:
                ws.cell(row=r, column=1, value=item["name"])
                ws.cell(row=r, column=2, value=round(item["balance"], 2)).alignment = Alignment(horizontal="right")
                _style_cell(ws.cell(row=r, column=1))
                _style_cell(ws.cell(row=r, column=2))
                r += 1
            ws.cell(row=r, column=1, value=f"Total {section_label}").font = Font(bold=True)
            ws.cell(row=r, column=2, value=round(data[section_key]["total"], 2)).font = Font(bold=True)
            ws.cell(row=r, column=2).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=1).border = THIN_BORDER
            ws.cell(row=r, column=2).border = THIN_BORDER
            r += 2
        ws.cell(row=r, column=1, value="Net Income").font = Font(bold=True, size=12)
        ws.cell(row=r, column=2, value=round(data["net_income"], 2)).font = Font(bold=True, size=12)
        ws.cell(row=r, column=2).alignment = Alignment(horizontal="right")
        ws.column_dimensions['A'].width = 40
        ws.column_dimensions['B'].width = 20
        wb.save(buf)
    else:
        pdf = FPDF()
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, f"Profit & Loss: {data['start_date']} to {data['end_date']}", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(5)
        for section_key, section_label in [("revenues", "Revenue"), ("expenses", "Expenses")]:
            pdf.set_font("Helvetica", "B", 12)
            pdf.cell(0, 8, section_label, new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", "B", 10)
            pdf.cell(90, 7, "Account", border=1)
            pdf.cell(30, 7, "Balance", border=1, align="C")
            pdf.ln()
            pdf.set_font("Helvetica", "", 10)
            for item in data[section_key]["items"]:
                pdf.cell(90, 7, item["name"], border=1)
                pdf.cell(30, 7, f"{item['balance']:,.2f}", border=1, align="R")
                pdf.ln()
            pdf.set_font("Helvetica", "B", 10)
            pdf.cell(90, 7, f"Total {section_label}", border=1)
            pdf.cell(30, 7, f"{data[section_key]['total']:,.2f}", border=1, align="R")
            pdf.ln()
            pdf.ln(3)
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(90, 8, "Net Income", border=1)
        pdf.cell(30, 8, f"{data['net_income']:,.2f}", border=1, align="R")
        buf.write(pdf.output())
    buf.seek(0)
    return buf


def export_cash_flow(data: dict, fmt: str) -> io.BytesIO:
    buf = io.BytesIO()
    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Cash Flow"
        ws.cell(row=1, column=1, value=f"Cash Flow: {data['start_date']} to {data['end_date']}").font = TITLE_FONT
        ws.cell(row=3, column=1, value="Total Inflows").font = Font(bold=True)
        ws.cell(row=3, column=2, value=round(data["total_inflows"], 2)).font = Font(size=11)
        ws.cell(row=3, column=2).alignment = Alignment(horizontal="right")
        ws.cell(row=4, column=1, value="Total Outflows").font = Font(bold=True)
        ws.cell(row=4, column=2, value=round(data["total_outflows"], 2)).font = Font(size=11)
        ws.cell(row=4, column=2).alignment = Alignment(horizontal="right")
        ws.cell(row=6, column=1, value="Net Cash Flow").font = Font(bold=True, size=12)
        ws.cell(row=6, column=2, value=round(data["net_cash_flow"], 2)).font = Font(bold=True, size=12)
        ws.cell(row=6, column=2).alignment = Alignment(horizontal="right")
        ws.column_dimensions['A'].width = 40
        ws.column_dimensions['B'].width = 20
        wb.save(buf)
    else:
        pdf = FPDF()
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, f"Cash Flow: {data['start_date']} to {data['end_date']}", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(8)
        pdf.set_font("Helvetica", "", 11)
        pdf.cell(90, 8, "Total Inflows", border=1)
        pdf.cell(30, 8, f"{data['total_inflows']:,.2f}", border=1, align="R")
        pdf.ln()
        pdf.cell(90, 8, "Total Outflows", border=1)
        pdf.cell(30, 8, f"{data['total_outflows']:,.2f}", border=1, align="R")
        pdf.ln()
        pdf.ln(4)
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(90, 8, "Net Cash Flow", border=1)
        pdf.cell(30, 8, f"{data['net_cash_flow']:,.2f}", border=1, align="R")
        buf.write(pdf.output())
    buf.seek(0)
    return buf


def export_trial_balance(data: dict, fmt: str) -> io.BytesIO:
    buf = io.BytesIO()
    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Trial Balance"
        ws.cell(row=1, column=1, value=f"Trial Balance as of {data['as_of_date']}").font = TITLE_FONT
        ws.cell(row=3, column=1, value="Account Code")
        ws.cell(row=3, column=2, value="Account Name")
        ws.cell(row=3, column=3, value="Debit")
        ws.cell(row=3, column=4, value="Credit")
        _style_header(ws, 3, 4)
        r = 4
        for item in data["items"]:
            ws.cell(row=r, column=1, value=item["code"])
            ws.cell(row=r, column=2, value=item["name"])
            ws.cell(row=r, column=3, value=round(item["debit"], 2) if item["debit"] else 0).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=4, value=round(item["credit"], 2) if item["credit"] else 0).alignment = Alignment(horizontal="right")
            for c in range(1, 5):
                _style_cell(ws.cell(row=r, column=c))
            r += 1
        ws.cell(row=r, column=1, value="Total").font = Font(bold=True)
        ws.cell(row=r, column=2).font = Font(bold=True)
        ws.cell(row=r, column=3, value=round(data["total_debit"], 2)).font = Font(bold=True)
        ws.cell(row=r, column=3).alignment = Alignment(horizontal="right")
        ws.cell(row=r, column=4, value=round(data["total_credit"], 2)).font = Font(bold=True)
        ws.cell(row=r, column=4).alignment = Alignment(horizontal="right")
        for c in range(1, 5):
            ws.cell(row=r, column=c).border = THIN_BORDER
        ws.column_dimensions['A'].width = 15
        ws.column_dimensions['B'].width = 35
        ws.column_dimensions['C'].width = 18
        ws.column_dimensions['D'].width = 18
        wb.save(buf)
    else:
        pdf = FPDF()
        pdf.add_page(orientation="L")
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, f"Trial Balance as of {data['as_of_date']}", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(5)
        pdf.set_font("Helvetica", "B", 9)
        col_w = [25, 70, 35, 35]
        headers = ["Code", "Account Name", "Debit", "Credit"]
        for i, h in enumerate(headers):
            pdf.cell(col_w[i], 7, h, border=1, align="C")
        pdf.ln()
        pdf.set_font("Helvetica", "", 9)
        for item in data["items"]:
            pdf.cell(col_w[0], 6, item["code"], border=1)
            pdf.cell(col_w[1], 6, item["name"], border=1)
            pdf.cell(col_w[2], 6, f"{item['debit']:,.2f}", border=1, align="R")
            pdf.cell(col_w[3], 6, f"{item['credit']:,.2f}", border=1, align="R")
            pdf.ln()
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(col_w[0], 7, "Total", border=1)
        pdf.cell(col_w[1], 7, "", border=1)
        pdf.cell(col_w[2], 7, f"{data['total_debit']:,.2f}", border=1, align="R")
        pdf.cell(col_w[3], 7, f"{data['total_credit']:,.2f}", border=1, align="R")
        buf.write(pdf.output())
    buf.seek(0)
    return buf


EXPORT_HANDLERS = {
    "balance-sheet": export_balance_sheet,
    "profit-loss": export_profit_loss,
    "cash-flow": export_cash_flow,
    "trial-balance": export_trial_balance,
}
