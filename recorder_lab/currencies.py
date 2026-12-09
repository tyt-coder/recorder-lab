"""Minor-unit digits per currency, matching Recorder.

Recorder stores amounts as integers in minor units and takes the number of digits from
Intl.NumberFormat. This table is that answer for every currency whose digits are not 2,
generated with Node. Safari can differ for a few currencies (for example IDR or HUF); if an
amount looks 100 times off, set the right digits in OVERRIDES.
"""
from decimal import Decimal

DIGITS = {
    "AFN": 0, "ALL": 0, "BHD": 3, "BIF": 0, "CLP": 0, "COP": 0, "DJF": 0, "GNF": 0, "HUF": 0,
    "IDR": 0, "IQD": 0, "IRR": 0, "ISK": 0, "JOD": 3, "JPY": 0, "KMF": 0, "KPW": 0, "KRW": 0,
    "KWD": 3, "LAK": 0, "LBP": 0, "LYD": 3, "MGA": 0, "MMK": 0, "OMR": 3, "PKR": 0, "PYG": 0,
    "RWF": 0, "SLL": 0, "SOS": 0, "SYP": 0, "TND": 3, "UGX": 0, "VND": 0, "VUV": 0, "XAF": 0,
    "XOF": 0, "XPF": 0, "YER": 0,
}
OVERRIDES: dict[str, int] = {}


def digits(code: str) -> int:
    return OVERRIDES.get(code, DIGITS.get(code, 2))


def to_decimal(minor: int, code: str) -> Decimal:
    """An exact decimal amount from integer minor units."""
    return Decimal(int(minor)).scaleb(-digits(code))


def to_number(minor: int, code: str) -> float:
    """A float for charts only; sums are always done on integer minor units."""
    return float(to_decimal(minor, code))


def format_money(minor: int, code: str) -> str:
    places = digits(code)
    return f"{code} {to_decimal(minor, code):,.{places}f}"
