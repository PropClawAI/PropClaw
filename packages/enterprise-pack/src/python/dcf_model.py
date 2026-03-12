#!/usr/bin/env python3
"""
PropClaw DCF Model
Inputs:  JSON file at argv[1] containing {deal, assumptions}
Outputs: model.json and model.xlsx written to directory at argv[2]

Python deps: numpy, pandas, openpyxl
"""
import sys
import json
import os

def dcf_model(deal: dict, assumptions: dict) -> dict:
    """Compute DCF metrics for a real estate investment."""
    purchase_price: float = assumptions["purchasePrice"]
    hold_years: int = int(assumptions["holdYears"])
    exit_cap_rate: float = assumptions["exitCapRate"]
    rent_growth: float = assumptions["rentGrowthRate"]
    expense_growth: float = assumptions["expenseGrowthRate"]
    vacancy_rate: float = assumptions["vacancyRate"]
    capex_reserve: float = assumptions["capExReserve"]
    loan_amount: float = assumptions.get("loanAmount") or 0.0
    interest_rate: float = assumptions.get("interestRate") or 0.0
    loan_term: int = int(assumptions.get("loanTermYears") or hold_years)

    base_noi: float = float(deal.get("noi") or 0.0)
    if base_noi == 0:
        # Estimate NOI from cap rate + purchase price if not provided
        cap_rate = float(deal.get("cap_rate") or 0.05)
        base_noi = purchase_price * cap_rate

    # Compute annual debt service
    annual_debt_service: float = 0.0
    if loan_amount > 0 and interest_rate > 0:
        monthly_rate = interest_rate / 12
        n_payments = loan_term * 12
        monthly_payment = loan_amount * (monthly_rate * (1 + monthly_rate) ** n_payments) / \
                          ((1 + monthly_rate) ** n_payments - 1)
        annual_debt_service = monthly_payment * 12

    equity_invested = purchase_price - loan_amount

    cash_flows: list[float] = [-equity_invested]  # Year 0: equity outflow
    noi = base_noi

    for year in range(1, hold_years + 1):
        # Apply growth rates
        if year > 1:
            noi *= (1 + rent_growth)

        # Effective NOI after vacancy and CapEx reserve
        effective_noi = noi * (1 - vacancy_rate) * (1 - capex_reserve)
        # Less expenses growth effect (simplified: expense_growth reduces NOI yield)
        effective_noi *= (1 - expense_growth) ** (year - 1) if year > 1 else 1.0

        # Cash flow before reversion
        cf = effective_noi - annual_debt_service

        if year == hold_years:
            # Terminal value (exit)
            terminal_noi = effective_noi
            terminal_value = terminal_noi / exit_cap_rate if exit_cap_rate > 0 else 0.0
            loan_balance = _remaining_balance(loan_amount, interest_rate, loan_term, hold_years)
            reversion_proceeds = terminal_value - loan_balance
            cf += reversion_proceeds

        cash_flows.append(cf)

    # IRR (Newton-Raphson)
    irr = _irr(cash_flows)

    # Equity multiple
    total_distributions = sum(cf for cf in cash_flows[1:])
    equity_multiple = (equity_invested + total_distributions) / equity_invested if equity_invested > 0 else None

    # DSCR (Year 1)
    year1_noi = base_noi * (1 - vacancy_rate) * (1 - capex_reserve)
    dscr = (year1_noi / annual_debt_service) if annual_debt_service > 0 else None

    # LTV
    ltv = (loan_amount / purchase_price) if purchase_price > 0 else None

    # Purchase cap rate
    purchase_cap_rate = base_noi / purchase_price if purchase_price > 0 else None

    # Sensitivity matrix: IRR vs exit_cap_rate x rent_growth
    sensitivity = _sensitivity_matrix(deal, assumptions)

    return {
        "irr": irr,
        "equityMultiple": round(equity_multiple, 4) if equity_multiple else None,
        "dscr": round(dscr, 4) if dscr is not None else None,
        "ltv": round(ltv, 4) if ltv is not None else None,
        "noi": round(base_noi, 2),
        "purchaseCapRate": round(purchase_cap_rate, 6) if purchase_cap_rate else None,
        "exitCapRate": exit_cap_rate,
        "sensitivityMatrix": sensitivity,
        "cashFlows": [round(cf, 2) for cf in cash_flows],
    }


def _remaining_balance(loan: float, rate: float, term_years: int, elapsed_years: int) -> float:
    """Remaining loan balance after elapsed_years of payments."""
    if loan == 0 or rate == 0:
        return 0.0
    monthly_rate = rate / 12
    n_total = term_years * 12
    n_elapsed = elapsed_years * 12
    balance = loan * ((1 + monthly_rate) ** n_total - (1 + monthly_rate) ** n_elapsed) / \
              ((1 + monthly_rate) ** n_total - 1)
    return max(0.0, balance)


def _irr(cash_flows: list[float], guess: float = 0.1, tol: float = 1e-6, max_iter: int = 1000) -> float | None:
    """Newton-Raphson IRR solver."""
    rate = guess
    for _ in range(max_iter):
        npv = sum(cf / (1 + rate) ** t for t, cf in enumerate(cash_flows))
        dnpv = sum(-t * cf / (1 + rate) ** (t + 1) for t, cf in enumerate(cash_flows))
        if abs(dnpv) < 1e-12:
            return None
        new_rate = rate - npv / dnpv
        if abs(new_rate - rate) < tol:
            return round(new_rate, 6)
        rate = new_rate
    return None


def _sensitivity_matrix(deal: dict, base_assumptions: dict) -> dict:
    """Compute IRR sensitivity to exit cap rate and rent growth."""
    exit_cap_variants = [-0.010, -0.005, 0.0, 0.005, 0.010]
    rent_growth_variants = [-0.01, 0.0, 0.01, 0.02, 0.03]
    matrix: dict = {}
    base_exit_cap = base_assumptions["exitCapRate"]
    base_rent_growth = base_assumptions["rentGrowthRate"]

    for delta_exit in exit_cap_variants:
        row: dict = {}
        for delta_rent in rent_growth_variants:
            mod = {**base_assumptions,
                   "exitCapRate": max(0.001, base_exit_cap + delta_exit),
                   "rentGrowthRate": base_rent_growth + delta_rent}
            result = dcf_model(deal, mod)
            row[f"{(base_rent_growth + delta_rent) * 100:.1f}%"] = result["irr"]
        matrix[f"{(base_exit_cap + delta_exit) * 100:.2f}%"] = row

    return matrix


def write_excel(output_dir: str, model: dict) -> None:
    """Write model.xlsx with key metrics and cash flow table."""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment

        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "DCF Model"

        header_font = Font(bold=True)
        header_fill = PatternFill("solid", fgColor="1F4E79")
        white_font = Font(color="FFFFFF", bold=True)

        def hdr(cell):
            cell.font = header_font
            cell.fill = header_fill
            cell.font = white_font
            cell.alignment = Alignment(horizontal="center")

        # Key metrics section
        ws["A1"] = "Metric"
        ws["B1"] = "Value"
        hdr(ws["A1"]); hdr(ws["B1"])
        metrics = [
            ("IRR", f"{model['irr'] * 100:.2f}%" if model.get('irr') else "N/A"),
            ("Equity Multiple", f"{model['equityMultiple']:.2f}x" if model.get('equityMultiple') else "N/A"),
            ("DSCR (Year 1)", f"{model['dscr']:.2f}" if model.get('dscr') is not None else "All-cash"),
            ("LTV", f"{model['ltv'] * 100:.1f}%" if model.get('ltv') is not None else "All-cash"),
            ("Purchase Cap Rate", f"{model['purchaseCapRate'] * 100:.2f}%" if model.get('purchaseCapRate') else "N/A"),
            ("Exit Cap Rate", f"{model['exitCapRate'] * 100:.2f}%"),
            ("NOI (Base)", f"${model['noi']:,.0f}"),
        ]
        for i, (label, value) in enumerate(metrics, start=2):
            ws[f"A{i}"] = label
            ws[f"B{i}"] = value

        # Cash flows
        ws["D1"] = "Year"
        ws["E1"] = "Cash Flow"
        hdr(ws["D1"]); hdr(ws["E1"])
        for i, cf in enumerate(model.get("cashFlows", [])):
            ws[f"D{i + 2}"] = i
            ws[f"E{i + 2}"] = round(cf, 2)

        ws.column_dimensions["A"].width = 22
        ws.column_dimensions["B"].width = 16
        ws.column_dimensions["D"].width = 8
        ws.column_dimensions["E"].width = 18

        wb.save(os.path.join(output_dir, "model.xlsx"))
    except ImportError:
        pass  # openpyxl not available, skip Excel output


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: dcf_model.py <input.json> <output_dir>", file=sys.stderr)
        sys.exit(1)

    input_path = sys.argv[1]
    output_dir = sys.argv[2]
    os.makedirs(output_dir, exist_ok=True)

    with open(input_path, "r") as f:
        payload = json.load(f)

    deal = payload["deal"]
    assumptions = payload["assumptions"]

    model = dcf_model(deal, assumptions)

    # Write model.json
    with open(os.path.join(output_dir, "model.json"), "w") as f:
        json.dump(model, f, indent=2)

    # Write model.xlsx (optional)
    write_excel(output_dir, model)

    print(json.dumps({"status": "ok", "outputDir": output_dir}))
