"""
app/middleware/audit.py — Audit logging helper for recording user actions
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog


async def log_audit(
    db: AsyncSession,
    action: str,
    actor_id: int | None = None,
    target_user_id: int | None = None,
    payload: dict | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor_id,
        target_user_id=target_user_id,
        action=action,
        payload=payload,
        ip_address=ip_address,
    )
    db.add(entry)
    await db.flush()
    return entry


def get_client_ip(request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return None
