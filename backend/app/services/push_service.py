import base64
import json
from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.date import DateTrigger
from pywebpush import webpush, WebPushException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.models import PushSubscription


TARGET_MS_EPOCH = None
TARGET_ISO = "2026-12-21T00:00:00+05:00"
TEST_NAME = "O'zbekiston Yangi tarixi — 1-sessiya"


def _remaining_text() -> str:
    from datetime import datetime as _dt, timezone as _tz, timedelta

    target = _dt.fromisoformat(TARGET_ISO)
    now = _dt.now(_tz(timedelta(hours=5)))
    delta = target - now
    if delta.total_seconds() <= 0:
        return "boshlandi"
    total = int(delta.total_seconds())
    days = total // 86400
    hours = (total % 86400) // 3600
    mins = (total % 3600) // 60
    parts = []
    if days:
        parts.append(f"{days} kun")
    if hours:
        parts.append(f"{hours} soat")
    if mins and not days:
        parts.append(f"{mins} daqiqa")
    return " ".join(parts) if parts else "bir necha daqiqa"


def send_daily_reminder():
    if not settings.VAPID_PRIVATE_KEY or not settings.VAPID_PUBLIC_KEY:
        return
    db: Session = SessionLocal()
    try:
        subs = db.query(PushSubscription).all()
        remaining = _remaining_text()
        message = f"Qo'lingiz bo'sh bo'lsa {TEST_NAME} testini ishlang, chunki sessiyaga {remaining} qoldi."
        payload = json.dumps({"title": "Eslatma", "body": message, "url": "/"})
        for sub in subs:
            try:
                webpush(
                    subscription_info={
                        "endpoint": sub.endpoint,
                        "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
                    },
                    data=payload,
                    vapid_private_key=settings.VAPID_PRIVATE_KEY,
                    vapid_claims={"sub": settings.VAPID_SUBJECT},
                )
            except WebPushException as e:
                # Remove expired/invalid subscriptions
                status_code = getattr(getattr(e, "response", None), "status_code", None)
                if status_code in (404, 410):
                    db.delete(sub)
                    db.commit()
            except Exception:
                pass
    finally:
        db.close()


def start_scheduler() -> BackgroundScheduler:
    scheduler = BackgroundScheduler(timezone="Asia/Tashkent")
    scheduler.add_job(
        send_daily_reminder,
        CronTrigger(hour=21, minute=0, timezone="Asia/Tashkent"),
        id="daily_reminder",
        replace_existing=True,
    )
    # One-time test reminder at 22:50 Uzbekistan time (2026-12-14).
    try:
        scheduler.add_job(
            send_daily_reminder,
            DateTrigger(run_date="2026-12-14 22:50:00", timezone="Asia/Tashkent"),
            id="one_time_test_reminder",
            replace_existing=True,
        )
    except Exception:
        pass
    scheduler.start()
    return scheduler