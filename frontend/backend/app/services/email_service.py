"""
app/services/email_service.py — Resend integration with HTML email templates
"""

import logging

import resend

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


def _configure_resend() -> None:
    resend.api_key = settings.resend_api_key


def _invitation_html(
    inviter_name: str,
    role: str,
    accept_url: str,
    app_name: str,
) -> str:
    role_labels = {
        "admin": "Administrateur",
        "predictor": "Prédicateur",
        "reader": "Lecteur",
    }
    role_label = role_labels.get(role, role)

    return f"""<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:'Inter',system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:40px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#0F172A;padding:28px 32px;">
          <span style="font-family:'Sora',system-ui,sans-serif;font-size:20px;font-weight:700;color:#F1F5F9;">
            Smart<span style="color:#22C55E;">Canteen</span>
          </span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px;">
          <h1 style="font-family:'Sora',system-ui,sans-serif;font-size:22px;font-weight:700;color:#0F172A;margin:0 0 16px;">
            Vous avez été invité !
          </h1>
          <p style="font-size:15px;color:#475569;line-height:1.6;margin:0 0 12px;">
            <strong style="color:#0F172A;">{inviter_name}</strong> vous invite à rejoindre
            <strong style="color:#0F172A;">{app_name}</strong> en tant que
            <span style="display:inline-block;background:#22C55E20;color:#15803D;padding:2px 10px;border-radius:999px;font-size:13px;font-weight:600;">{role_label}</span>.
          </p>
          <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 28px;">
            Cliquez sur le bouton ci-dessous pour créer votre compte et accéder à la plateforme.
            Ce lien expire dans <strong>7 jours</strong>.
          </p>
          <!-- CTA -->
          <table cellpadding="0" cellspacing="0"><tr><td>
            <a href="{accept_url}"
               style="display:inline-block;background:#22C55E;color:#FFFFFF;font-size:14px;font-weight:600;
                      padding:12px 28px;border-radius:12px;text-decoration:none;">
              Accepter l'invitation
            </a>
          </td></tr></table>
          <p style="font-size:12px;color:#94A3B8;margin:24px 0 0;line-height:1.5;">
            Si vous n'attendiez pas cette invitation, vous pouvez ignorer cet email.
          </p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
          <p style="font-size:12px;color:#94A3B8;margin:0;text-align:center;">
            &copy; {app_name} — La restauration collective réinventée.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def _welcome_html(full_name: str, login_url: str, app_name: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:'Inter',system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:40px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#0F172A;padding:28px 32px;">
          <span style="font-family:'Sora',system-ui,sans-serif;font-size:20px;font-weight:700;color:#F1F5F9;">
            Smart<span style="color:#22C55E;">Canteen</span>
          </span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px;">
          <h1 style="font-family:'Sora',system-ui,sans-serif;font-size:22px;font-weight:700;color:#0F172A;margin:0 0 16px;">
            Bienvenue, {full_name} !
          </h1>
          <p style="font-size:15px;color:#475569;line-height:1.6;margin:0 0 12px;">
            Votre compte <strong style="color:#0F172A;">{app_name}</strong> est maintenant actif.
            Vous pouvez vous connecter et commencer à utiliser la plateforme.
          </p>
          <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 28px;">
            Transformez la restauration collective grâce à l'IA prédictive pour un futur sans gaspillage.
          </p>
          <!-- CTA -->
          <table cellpadding="0" cellspacing="0"><tr><td>
            <a href="{login_url}"
               style="display:inline-block;background:#22C55E;color:#FFFFFF;font-size:14px;font-weight:600;
                      padding:12px 28px;border-radius:12px;text-decoration:none;">
              Accéder à {app_name}
            </a>
          </td></tr></table>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
          <p style="font-size:12px;color:#94A3B8;margin:0;text-align:center;">
            &copy; {app_name} — La restauration collective réinventée.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


async def send_invitation_email(
    to_email: str,
    inviter_name: str,
    role: str,
    raw_token: str,
) -> bool:
    _configure_resend()
    accept_url = f"{settings.frontend_url}/invitations/accept?token={raw_token}"
    html = _invitation_html(inviter_name, role, accept_url, settings.app_name)

    try:
        resend.Emails.send({
            "from": f"{settings.app_name} <{settings.from_email}>",
            "to": [to_email],
            "subject": f"Vous avez été invité sur {settings.app_name}",
            "html": html,
        })
        logger.info("Invitation email sent to %s", to_email)
        return True
    except Exception:
        logger.exception("Failed to send invitation email to %s", to_email)
        return False


async def send_welcome_email(to_email: str, full_name: str) -> bool:
    _configure_resend()
    login_url = f"{settings.frontend_url}/login"
    html = _welcome_html(full_name, login_url, settings.app_name)

    try:
        resend.Emails.send({
            "from": f"{settings.app_name} <{settings.from_email}>",
            "to": [to_email],
            "subject": f"Bienvenue sur {settings.app_name} !",
            "html": html,
        })
        logger.info("Welcome email sent to %s", to_email)
        return True
    except Exception:
        logger.exception("Failed to send welcome email to %s", to_email)
        return False
