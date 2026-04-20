"""
app/utils/name_from_email.py — Dérivation d'un nom affichable depuis l'email local-part.

Changements : nouveau helper pour le mode invitation sans SMTP (compte créé sans saisie invité).
"""


def derive_name_from_email(email: str) -> str:
    local = email.split("@", 1)[0].strip()
    parts = local.replace(".", " ").replace("_", " ").split()
    titled = " ".join(p.capitalize() for p in parts if p)
    return titled if titled else local
