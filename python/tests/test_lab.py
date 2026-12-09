import json
from datetime import date

import pandas as pd
import pytest

from recorder_lab.analysis import by_group, month_forecast, monthly_totals, recurring_candidates, unusual_groups
from recorder_lab.currencies import digits, format_money, to_decimal
from recorder_lab.load import BackupError, load_backup
from recorder_lab.sample import sample_backup


def backup(expenses, recurring=()):
    data = sample_backup(date(2026, 12, 9), months=1)
    data["expenses"] = [{"version": 5, "id": f"e{i}", "name": name, "currency": cur, "amount": amount, "date": day,
                         "time": "", "categoryId": cat, "note": "", "paymentId": None, "accountId": None,
                         "claim": claim} for i, (name, cur, amount, day, cat, claim) in enumerate(expenses)]
    data["recurring"] = list(recurring)
    return load_backup(json.dumps(data))


def e(name, amount, day, cat="c0", cur="MYR", claim=None):
    return (name, cur, amount, day, cat, claim)


def test_currency_digits_follow_recorder():
    assert digits("MYR") == 2 and digits("JPY") == 0 and digits("KWD") == 3
    assert str(to_decimal(12345, "MYR")) == "123.45"
    assert str(to_decimal(12345, "JPY")) == "12345"
    assert str(to_decimal(12345, "KWD")) == "12.345"
    assert format_money(123456789, "MYR") == "MYR 1,234,567.89"


def test_load_reads_every_table_and_reimbursements():
    book = load_backup(json.dumps(sample_backup(date(2026, 12, 9))))
    assert {"MYR", "SGD"} <= set(book.currencies)
    assert len(book.accounts) == 4 and not book.deposits.empty and not book.transfers.empty
    assert book.expenses["date"].dt.year.min() >= 2025
    claimed = backup([e("Taxi", 5000, "2026-12-01", claim={"mode": "partial", "expected": 3000, "received": 2000})])
    row = claimed.expenses.iloc[0]
    assert row.amount_minor == 5000 and row.claim_received_minor == 2000 and row.net_minor == 3000
    assert row.category == "Food & drink"


def test_load_refuses_other_files_whole():
    with pytest.raises(BackupError, match="not a JSON"):
        load_backup(b"date,name\n")
    with pytest.raises(BackupError, match="doesn't look like"):
        load_backup(json.dumps({"hello": 1}))
    old = sample_backup(months=1); old["version"] = 13
    with pytest.raises(BackupError, match="version 13"):
        load_backup(json.dumps(old))


def test_monthly_totals_keep_currencies_apart_and_count_empty_months():
    book = backup([e("A", 1000, "2026-10-05"), e("B", 500, "2026-12-01"), e("C", 900, "2026-12-02", cur="SGD"),
                   e("Paid back", 700, "2026-12-03", claim={"mode": "full", "expected": 700, "received": 700})])
    myr = monthly_totals(book.expenses, "MYR", ["2026-10", "2026-11", "2026-12"])
    assert myr["amount_minor"].tolist() == [1000, 0, 500]
    assert monthly_totals(book.expenses, "SGD", ["2026-12"])["amount_minor"].tolist() == [900]


def test_breakdown_by_category_with_shares():
    book = backup([e("A", 3000, "2026-12-01", "c0"), e("B", 1000, "2026-12-02", "c1"), e("C", 9999, "2026-11-30", "c1")])
    table = by_group(book.expenses, "MYR", date(2026, 12, 1), date(2026, 12, 31))
    assert table["group"].tolist() == ["Food & drink", "Transport"]
    assert table["amount_minor"].tolist() == [3000, 1000]
    assert table["share"].tolist() == [0.75, 0.25]


def test_forecast_adds_the_usual_rest_of_month():
    # Each earlier month: rent on the 3rd, then some spending after the 9th.
    rows = []
    for m, later in zip(range(6, 12), [100, 200, 300, 400, 500, 600]):
        rows += [e("Rent", 1000, f"2026-{m:02d}-03"), e("Later", later, f"2026-{m:02d}-20")]
    book = backup(rows + [e("Rent", 1000, "2026-12-03"), e("Laptop", 4000, "2026-12-05")])
    f = month_forecast(book.expenses, "MYR", date(2026, 12, 9))
    assert f["so_far_minor"] == 5000 and f["days"] == 31 and f["day"] == 9
    # So far, plus the median spending after the 9th (350): the laptop isn't stretched over the month.
    assert f["projected_minor"] == 5350
    assert f["typical_minor"] == 1350


def test_unusual_compares_the_same_days_of_previous_months():
    rows = []
    for m in range(6, 12):
        rows += [e("Food", 1000, f"2026-{m:02d}-05"), e("Late food", 5000, f"2026-{m:02d}-25"), e("Bus", 300, f"2026-{m:02d}-05", "c1")]
    rows += [e("Food", 1100, "2026-12-05"), e("Feast", 2000, "2026-12-06"), e("Bus", 310, "2026-12-05", "c1"),
             e("Shoes", 4000, "2026-12-07", "c2")]
    flagged = unusual_groups(rows and backup(rows).expenses, "MYR", date(2026, 12, 9))
    assert flagged["group"].tolist() == ["Shopping", "Food & drink"]
    food = flagged.set_index("group").loc["Food & drink"]
    assert food.usual_minor == 1000 and food.times == pytest.approx(3.1)
    assert pd.isna(flagged.set_index("group").loc["Shopping"].times)


def test_recurring_candidates_find_regular_expenses_not_yet_recurring():
    rows = [e("Streaming", 5490, f"2026-{m:02d}-03") for m in range(7, 13)]
    rows += [e("Phone bill", 8800 if m % 2 else 9300, f"2026-{m:02d}-15") for m in range(7, 12)]
    rows += [e("gym class!", 3000, d) for d in ["2026-11-07", "2026-11-14", "2026-11-21", "2026-11-28"]]
    rows += [e("Lunch", amount, d) for amount, d in [(900, "2026-11-01"), (2500, "2026-12-01"), (1200, "2026-10-01")]]
    rows += [e("Rent", 150000, f"2026-{m:02d}-01") for m in range(9, 13)]
    rent_rule = {"version": 1, "id": "r", "kind": "expense", "frequency": "monthly", "start": "2026-09-01",
                 "next": "2027-01-01", "time": "", "paused": False, "entry": {"name": "Rent"}}
    book = backup(rows, [rent_rule])
    found = recurring_candidates(book.expenses, "MYR", known_names=book.recurring["name"])
    assert found["name"].tolist() == ["Phone bill", "Streaming", "gym class!"]
    assert found["frequency"].tolist() == ["Monthly", "Monthly", "Weekly"]
    assert found.set_index("name").loc["Streaming"]["count"] == 6
