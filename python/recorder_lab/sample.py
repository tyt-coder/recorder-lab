"""Made-up data in Recorder's backup format, for trying the dashboard without your own file.

Run `python -m recorder_lab.sample > data/sample.json` to save it. It follows the backup's shape
but is not meant to be restored into the app.
"""
import json
import random
import sys
from datetime import date, timedelta

CATEGORIES = ["Food & drink", "Transport", "Shopping", "Bills", "Other"]
PAYMENTS = ["Cash", "Debit card", "Credit card", "Bank transfer", "E-wallet"]


def sample_backup(today: date | None = None, months: int = 14, seed: int = 7) -> dict:
    today = today or date.today()
    rng = random.Random(seed)
    start = (today.replace(day=1) - timedelta(days=31 * (months - 1))).replace(day=1)
    cats = [{"version": 2, "id": f"c{i}", "name": n, "emoji": ""} for i, n in enumerate(CATEGORIES)]
    pays = [{"version": 1, "id": f"p{i}", "name": n, "color": "#888888"} for i, n in enumerate(PAYMENTS)]
    account = lambda id, name, type, currency, opening: {
        "version": 4, "id": id, "name": name, "currency": currency, "opening": opening, "paymentIds": [],
        "type": type, "archived": False, "portfolio": "", "updateEvery": 7 if type == "investment" else 0}
    accounts = [account("bank", "Main bank", "bank", "MYR", 500000), account("card", "Credit card", "credit", "MYR", 0),
                account("sgd", "SGD account", "bank", "SGD", 80000), account("fund", "Index fund", "investment", "MYR", 1000000)]
    expenses, deposits, transfers, adjustments = [], [], [], []

    def expense(day, name, category, amount, currency="MYR", payment=2, account="card"):
        expenses.append({"version": 5, "id": f"e{len(expenses)}", "name": name, "currency": currency,
                         "amount": amount, "date": day.isoformat(), "time": "", "categoryId": f"c{category}",
                         "note": "", "paymentId": f"p{payment}", "accountId": account, "claim": None})

    day = start
    while day <= today:
        if rng.random() < 0.8:
            expense(day, rng.choice(["Lunch", "Coffee", "Dinner", "Groceries"]), 0, rng.randint(800, 6000), payment=4, account=None)
        if rng.random() < 0.3:
            expense(day, rng.choice(["Grab", "Fuel", "Parking"]), 1, rng.randint(500, 4500), payment=4, account=None)
        if rng.random() < 0.07:
            expense(day, rng.choice(["Shoes", "Books", "Headphones", "Clothes"]), 2, rng.randint(3000, 30000))
        if day.weekday() == 5:
            expense(day, "Gym class", 4, 3000, payment=1, account="bank")
        if day.day == 3:
            expense(day, "Rent", 3, 150000, payment=3, account="bank")
            expense(day, "Streaming", 3, 5490)
        if day.day == 15:
            expense(day, "Phone bill", 3, 8800 + rng.choice([0, 0, 500]), payment=3, account="bank")
            deposits.append({"version": 2, "id": f"d{len(deposits)}", "accountId": "bank", "source": "Salary",
                             "amount": 650000, "date": day.isoformat(), "time": ""})
            transfers.append({"version": 3, "id": f"t{len(transfers)}", "from": "bank", "to": "fund", "amount": 50000,
                              "received": 50000, "date": day.isoformat(), "time": ""})
            adjustments.append({"version": 2, "id": f"a{len(adjustments)}", "accountId": "fund",
                                "amount": rng.randint(-20000, 40000), "date": day.isoformat(), "time": ""})
        if day.day == 20 and rng.random() < 0.4:
            expense(day, "Hawker meal", 0, rng.randint(500, 1500), currency="SGD", payment=0, account="sgd")
        day += timedelta(days=1)

    # A recent splurge, so "unusual spending" has something to show.
    expense(today, "New laptop", 2, 420000)
    return {"version": 14, "recurring": [], "deposits": deposits, "adjustments": adjustments, "accounts": accounts,
            "goals": [], "transfers": transfers, "paymentTypes": pays, "categories": cats, "expenses": expenses,
            "settings": {"version": 5, "currency": "MYR", "enabled": ["MYR", "SGD"]}}


if __name__ == "__main__":
    json.dump(sample_backup(), sys.stdout, indent=2)
