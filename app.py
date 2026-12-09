"""Recorder Lab: a local dashboard over a Recorder JSON backup.

Run with `streamlit run app.py`. The file you choose is read in memory and never saved or sent.
"""
import json
from datetime import date

import altair as alt
import pandas as pd
import streamlit as st

from recorder_lab.analysis import by_group, month_forecast, month_keys, monthly_totals, recurring_candidates, unusual_groups
from recorder_lab.currencies import digits, format_money, to_number
from recorder_lab.load import BackupError, load_backup
from recorder_lab.sample import sample_backup

st.set_page_config(page_title="Recorder Lab", page_icon="📊", layout="wide")


@st.cache_data(show_spinner=False)
def read(raw: bytes):
    return load_backup(raw)


st.sidebar.title("Recorder Lab")
upload = st.sidebar.file_uploader("Recorder JSON backup", type="json",
                                  help="In Recorder: Settings › Backup & data › Export JSON backup. "
                                       "The file is read in memory on this computer only.")
use_sample = st.sidebar.toggle("Use sample data", value=upload is None, disabled=upload is not None)

if upload is not None:
    raw = upload.getvalue()
elif use_sample:
    raw = json.dumps(sample_backup()).encode()
else:
    st.info("Choose a Recorder JSON backup in the sidebar, or turn on sample data.")
    st.stop()

try:
    book = read(raw)
except BackupError as error:
    st.error(str(error))
    st.stop()

currencies = book.currencies
currency = st.sidebar.selectbox("Currency", currencies,
                                index=currencies.index(book.default_currency) if book.default_currency in currencies else 0,
                                help="Amounts in different currencies are never added together.")
today = st.sidebar.date_input("As of", value=date.today())
money = lambda minor: format_money(minor, currency)
money_column = st.column_config.NumberColumn(currency, format=f"%.{digits(currency)}f")
amounts = lambda frame, col="amount_minor": frame.assign(**{currency: frame[col].map(lambda m: to_number(m, currency))})

if upload is None:
    st.caption("Showing made-up sample data.")
expenses = book.expenses
if expenses.empty:
    st.warning("This backup has no expenses yet.")
    st.stop()

overview, groups, unusual, recurring, data = st.tabs(["Overview", "Breakdown", "Unusual", "Recurring", "Data"])

with overview:
    forecast = month_forecast(expenses, currency, today)
    a, b, c = st.columns(3)
    a.metric("Spent this month", money(forecast["so_far_minor"]), help=f"Day {forecast['day']} of {forecast['days']}")
    delta = forecast["projected_minor"] - forecast["typical_minor"]
    b.metric("On pace for", money(forecast["projected_minor"]),
             delta=money(delta) + " vs typical" if forecast["typical_minor"] else None, delta_color="inverse",
             help="Spent so far, plus what you usually spend in the rest of the month (median of the 6 months before).")
    c.metric("Typical month", money(forecast["typical_minor"]), help="Median of the 6 complete months before this one.")

    first = expenses["date"].min().strftime("%Y-%m")
    months = month_keys(max(first, str(pd.Period(today, freq="M") - 11)), today.strftime("%Y-%m"))
    monthly = amounts(monthly_totals(expenses, currency, months))
    monthly["label"] = pd.to_datetime(monthly["month"]).dt.strftime("%b %y")
    st.subheader("Spending by month")
    st.altair_chart(alt.Chart(monthly).mark_bar(cornerRadiusTopLeft=3, cornerRadiusTopRight=3).encode(
        x=alt.X("label:O", sort=None, title=None, axis=alt.Axis(labelAngle=0)), y=alt.Y(f"{currency}:Q", title=currency),
        tooltip=[alt.Tooltip("label:O", title="Month"), alt.Tooltip(f"{currency}:Q", format=",.2f")]), use_container_width=True)

with groups:
    field = st.radio("Group by", ["category", "payment", "account"], horizontal=True,
                     format_func=lambda f: {"category": "Category", "payment": "Payment type", "account": "Account"}[f])
    start, end = st.date_input("Period", value=(today.replace(day=1), today))
    table = amounts(by_group(expenses, currency, start, end, field))
    if table.empty:
        st.info("No spending in this period.")
    else:
        st.altair_chart(alt.Chart(table).mark_bar(cornerRadiusTopRight=3, cornerRadiusBottomRight=3).encode(
            y=alt.Y("group:N", sort="-x", title=None), x=alt.X(f"{currency}:Q", title=currency, axis=alt.Axis(tickCount=5)),
            tooltip=["group", alt.Tooltip(f"{currency}:Q", format=",.2f"), "count", alt.Tooltip("share:Q", format=".0%")]),
            use_container_width=True)
        st.dataframe(table[["group", currency, "count", "share"]], hide_index=True, column_config={
            "group": "Group", currency: money_column, "count": "Expenses",
            "share": st.column_config.NumberColumn("Share", format="percent")})

with unusual:
    st.write("Categories well above their usual level, comparing the same days of the month "
             "against the median of the previous 6 months.")
    flagged = unusual_groups(expenses, currency, today)
    if flagged.empty:
        st.success("Nothing unusual this month.")
    for row in flagged.itertuples():
        times = f"{row.times:.1f}× usual" if row.times else "new this month"
        st.warning(f"**{row.group}**: {money(row.amount_minor)} so far, {times} (usual {money(row.usual_minor)})")

with recurring:
    st.write("Expenses that repeat on a regular schedule but aren't set up as recurring in Recorder.")
    found = recurring_candidates(expenses, currency, known_names=book.recurring["name"])
    if found.empty:
        st.info("No regular expenses found that aren't already recurring.")
    else:
        st.dataframe(amounts(found, "typical_minor")[["name", "frequency", "count", currency, "last", "category"]],
                     hide_index=True, column_config={"name": "Name", "frequency": "Looks", "count": "Times",
                                                     currency: money_column, "last": "Last", "category": "Category"})

with data:
    shown = amounts(expenses[expenses["currency"] == currency], "net_minor").drop(columns=["amount_minor", "claim_received_minor", "net_minor"])
    st.dataframe(shown.sort_values("date", ascending=False), hide_index=True, column_config={
        "date": st.column_config.DateColumn("Date"), currency: money_column})
