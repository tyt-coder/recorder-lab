"""Spending analysis over a Book's expenses, one currency at a time.

Every function takes the expenses table from load.py and works on integer minor units
(`net_minor`: the amount after any reimbursement received). Nothing here draws or prints.
"""
import calendar
import re
from datetime import date

import pandas as pd


def spent(expenses: pd.DataFrame, currency: str) -> pd.DataFrame:
    """Expenses in one currency that still cost something after reimbursement."""
    return expenses[(expenses["currency"] == currency) & (expenses["net_minor"] > 0)]


def _month(frame: pd.DataFrame) -> pd.Series:
    return frame["date"].dt.strftime("%Y-%m")


def month_keys(first: str, last: str) -> list[str]:
    """'YYYY-MM' keys from first to last, inclusive."""
    return [p.strftime("%Y-%m") for p in pd.period_range(first, last, freq="M")]


def monthly_totals(expenses: pd.DataFrame, currency: str, months: list[str]) -> pd.DataFrame:
    """Spending per month, with empty months as 0."""
    rows = spent(expenses, currency)
    totals = rows.groupby(_month(rows))["net_minor"].sum()
    return pd.DataFrame({"month": months, "amount_minor": [int(totals.get(m, 0)) for m in months]})


def by_group(expenses: pd.DataFrame, currency: str, start: date, end: date, field: str = "category") -> pd.DataFrame:
    """Totals per category (or payment type, or account) between two dates, largest first, with shares."""
    rows = spent(expenses, currency)
    rows = rows[(rows["date"] >= pd.Timestamp(start)) & (rows["date"] <= pd.Timestamp(end))]
    grouped = (rows.assign(group=rows[field].fillna("None"))
               .groupby("group").agg(amount_minor=("net_minor", "sum"), count=("net_minor", "size"))
               .reset_index().sort_values(["amount_minor", "group"], ascending=[False, True]))
    total = int(grouped["amount_minor"].sum())
    grouped["share"] = grouped["amount_minor"] / total if total else 0.0
    return grouped.reset_index(drop=True)


def month_forecast(expenses: pd.DataFrame, currency: str, today: date, lookback: int = 6) -> dict:
    """This month so far, a projection for the whole month, and a typical month for comparison.

    The projection is what you have spent so far plus what you usually spend in the rest of the
    month: the median, over the `lookback` complete months before this one, of the spending after
    today's day of the month. A one-off purchase or rent paid early in the month is therefore not
    stretched across the remaining days. The typical month is the median whole month, counting
    months with no spending as 0.
    """
    month = today.strftime("%Y-%m")
    days = calendar.monthrange(today.year, today.month)[1]
    so_far = int(monthly_totals(expenses, currency, [month])["amount_minor"].iloc[0])
    previous = pd.Period(month, freq="M") - 1
    history = month_keys(str(previous - (lookback - 1)), str(previous))
    past = monthly_totals(expenses, currency, history)["amount_minor"]
    rows = spent(expenses, currency)
    later = rows[rows["date"].dt.day > today.day]
    rest = monthly_totals(later, currency, history)["amount_minor"]
    return {
        "month": month, "so_far_minor": so_far, "day": today.day, "days": days,
        "projected_minor": so_far + int(rest.median()),
        "typical_minor": int(past.median()),
    }


def unusual_groups(expenses: pd.DataFrame, currency: str, today: date, field: str = "category",
                   lookback: int = 6, ratio: float = 1.3, min_share: float = 0.05) -> pd.DataFrame:
    """Categories spending well above their usual level this month.

    Usual is the median of the same days (1 to today's day) in each of the `lookback` months before,
    so a half-finished month is compared fairly. A group is flagged when it is at least `ratio`
    times its usual level and is at least `min_share` of this month's spending.
    """
    rows = spent(expenses, currency)
    rows = rows.assign(month=_month(rows), group=rows[field].fillna("None"))
    same_days = rows[rows["date"].dt.day <= today.day]
    month = today.strftime("%Y-%m")
    previous = pd.Period(month, freq="M") - 1
    history = month_keys(str(previous - (lookback - 1)), str(previous))
    now = same_days[same_days["month"] == month].groupby("group")["net_minor"].sum()
    total = int(now.sum())
    table = (same_days[same_days["month"].isin(history)]
             .pivot_table(index="group", columns="month", values="net_minor", aggfunc="sum", fill_value=0)
             .reindex(columns=history, fill_value=0))
    out = []
    for group, amount in now.items():
        usual = int(table.loc[group].median()) if group in table.index else 0
        if total and amount / total >= min_share and amount >= ratio * usual:
            out.append({"group": group, "amount_minor": int(amount), "usual_minor": usual,
                        "times": amount / usual if usual else None})
    frame = pd.DataFrame(out, columns=["group", "amount_minor", "usual_minor", "times"])
    return frame.sort_values("amount_minor", ascending=False).reset_index(drop=True)


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def recurring_candidates(expenses: pd.DataFrame, currency: str, known_names=(), min_count: int = 3,
                         max_spread: float = 0.15) -> pd.DataFrame:
    """Expenses that look regular (weekly, monthly or yearly) but aren't set up as recurring.

    Expenses are grouped by name (ignoring case and punctuation). A group qualifies when it has at
    least `min_count` entries, the median gap between them fits a frequency, and the amounts vary
    by at most `max_spread` around their median.
    """
    known = {_key(n) for n in known_names if n}
    rows = spent(expenses, currency).assign(key=lambda f: f["name"].map(_key))
    frequencies = [("Weekly", 6, 8), ("Monthly", 26, 35), ("Yearly", 350, 380)]
    out = []
    for key, group in rows.groupby("key"):
        if key in known or len(group) < min_count:
            continue
        group = group.sort_values("date")
        gaps = group["date"].diff().dt.days.dropna()
        gap = gaps.median()
        frequency = next((label for label, low, high in frequencies if low <= gap <= high), None)
        median = int(group["net_minor"].median())
        spread = (group["net_minor"] - median).abs().max() / median if median else 1
        if frequency and spread <= max_spread:
            out.append({"name": group["name"].iloc[-1], "frequency": frequency, "count": len(group),
                        "typical_minor": median, "last": group["date"].iloc[-1].date(),
                        "category": group["category"].iloc[-1]})
    frame = pd.DataFrame(out, columns=["name", "frequency", "count", "typical_minor", "last", "category"])
    return frame.sort_values("typical_minor", ascending=False).reset_index(drop=True)
