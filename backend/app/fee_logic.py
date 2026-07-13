import calendar
from datetime import date, timedelta

GRACE_DAYS = 20
FINE_PER_DAY = 100


def current_month_due(joining_date: date, payments: list) -> dict | None:
    """
    Mirrors the house rule: 'Candidate should pay hostel fee on date; if not
    paid after 4 days of joining date, charged Rs.100 fine for every day.'
    Due day-of-month = joining day (capped to days in the current month).
    """
    if not joining_date:
        return None

    today = date.today()
    month_key = f"{today.year}-{today.month:02d}"

    paid = next((p for p in payments if p.month == month_key), None)

    last_day_of_month = calendar.monthrange(today.year, today.month)[1]
    due_day = min(joining_date.day, last_day_of_month)
    due_date = date(today.year, today.month, due_day)
    grace_end = due_date + timedelta(days=GRACE_DAYS)

    fine = 0
    if paid:
        status = "paid"
    elif today <= due_date:
        status = "due"
    elif today <= grace_end:
        status = "grace"
    else:
        status = "overdue"
        fine = max(0, (today - grace_end).days) * FINE_PER_DAY

    return {"month": month_key, "due_date": due_date, "status": status, "fine": fine}


def vacate_eligibility(notice_date: date | None, planned_vacate: date | None):
    if not notice_date or not planned_vacate:
        return None
    days_notice = (planned_vacate - notice_date).days
    return {"days_notice": days_notice, "eligible": days_notice >= 7}
