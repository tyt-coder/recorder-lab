"""Read a Recorder JSON backup into pandas tables.

Amounts stay integer minor units (columns ending in `_minor`); dates stay the user's local
calendar dates. Only the current backup version is read: an older file can be restored into
the app and exported again.
"""
import json
from dataclasses import dataclass

import pandas as pd

SUPPORTED_VERSION = 14


class BackupError(ValueError):
    pass


@dataclass
class Book:
    expenses: pd.DataFrame
    deposits: pd.DataFrame
    transfers: pd.DataFrame
    adjustments: pd.DataFrame
    accounts: pd.DataFrame
    recurring: pd.DataFrame
    default_currency: str

    @property
    def currencies(self) -> list[str]:
        found = set(self.expenses["currency"]) | set(self.accounts["currency"])
        return sorted(found) or [self.default_currency]


def _require(condition, message):
    if not condition:
        raise BackupError(message)


def _dates(frame: pd.DataFrame) -> pd.DataFrame:
    if not frame.empty:
        frame["date"] = pd.to_datetime(frame["date"], format="%Y-%m-%d")
    return frame


def load_backup(source: str | bytes) -> Book:
    try:
        data = json.loads(source)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise BackupError("This is not a JSON file.") from error
    _require(isinstance(data, dict) and "expenses" in data and "settings" in data,
             "This doesn't look like a Recorder backup. Export it from Settings › Backup & data.")
    version = data.get("version")
    _require(version == SUPPORTED_VERSION,
             f"Backup version {version} isn't supported here (expected {SUPPORTED_VERSION}). "
             "Restore it into Recorder and export a new backup.")
    for key in ("expenses", "deposits", "transfers", "adjustments", "accounts", "categories",
                "paymentTypes", "recurring"):
        _require(isinstance(data.get(key), list), f"The backup is missing {key}.")

    categories = {c["id"]: c["name"] for c in data["categories"]}
    payments = {p["id"]: p["name"] for p in data["paymentTypes"]}
    accounts = {a["id"]: a for a in data["accounts"]}
    account_name = lambda key: accounts[key]["name"] if key in accounts else None
    currency_of = lambda key: accounts[key]["currency"]

    expense_rows = []
    for e in data["expenses"]:
        _require(isinstance(e.get("amount"), int) and e["amount"] > 0, "An expense has an invalid amount.")
        claim = e.get("claim") or {}
        received = claim.get("received") or 0
        expense_rows.append({
            "id": e["id"], "date": e["date"], "time": e.get("time", ""), "name": e["name"],
            "category": categories.get(e["categoryId"], "Unknown"),
            "payment": payments.get(e.get("paymentId")), "account": account_name(e.get("accountId")),
            "currency": e["currency"], "amount_minor": e["amount"], "claim_received_minor": received,
            "net_minor": e["amount"] - received, "note": e.get("note", ""),
        })
    expenses = _dates(pd.DataFrame(expense_rows, columns=[
        "id", "date", "time", "name", "category", "payment", "account", "currency",
        "amount_minor", "claim_received_minor", "net_minor", "note"]))

    deposits = _dates(pd.DataFrame([{
        "date": d["date"], "account": account_name(d["accountId"]), "source": d["source"],
        "currency": currency_of(d["accountId"]), "amount_minor": d["amount"]} for d in data["deposits"]],
        columns=["date", "account", "source", "currency", "amount_minor"]))
    transfers = _dates(pd.DataFrame([{
        "date": t["date"], "from_account": account_name(t["from"]), "to_account": account_name(t["to"]),
        "from_currency": currency_of(t["from"]), "amount_minor": t["amount"],
        "to_currency": currency_of(t["to"]), "received_minor": t.get("received", t["amount"])}
        for t in data["transfers"]],
        columns=["date", "from_account", "to_account", "from_currency", "amount_minor", "to_currency", "received_minor"]))
    adjustments = _dates(pd.DataFrame([{
        "date": a["date"], "account": account_name(a["accountId"]), "currency": currency_of(a["accountId"]),
        "amount_minor": a["amount"]} for a in data["adjustments"]],
        columns=["date", "account", "currency", "amount_minor"]))
    account_frame = pd.DataFrame([{
        "id": a["id"], "name": a["name"], "type": a.get("type", "bank"), "currency": a["currency"],
        "opening_minor": a["opening"], "archived": a.get("archived", False)} for a in data["accounts"]],
        columns=["id", "name", "type", "currency", "opening_minor", "archived"])
    recurring = pd.DataFrame([{
        "kind": r["kind"], "frequency": r["frequency"], "name": r["entry"].get("name") or r["entry"].get("source"),
        "paused": r.get("paused", False)} for r in data["recurring"]],
        columns=["kind", "frequency", "name", "paused"])

    return Book(expenses, deposits, transfers, adjustments, account_frame, recurring,
                data["settings"].get("currency", "MYR"))
