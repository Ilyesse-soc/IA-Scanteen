"""
app/utils/password.py — Génération de mots de passe sécurisés (secrets uniquement).

Changements vs absence de ce module : nouvelle fonction generate_secure_password()
pour le mode invitation sans SMTP (16 caractères, contraintes explicites).
"""

import secrets
import string


def generate_secure_password(length: int = 16) -> str:
    """Génère un mot de passe de `length` caractères avec contraintes minimales par catégorie."""
    uppercase = [c for c in string.ascii_uppercase if c not in "OI"]
    lowercase = [c for c in string.ascii_lowercase if c not in "l"]
    digits = [c for c in string.digits if c not in "01"]
    specials = list("@#$%^&*!?+-")
    all_chars = uppercase + lowercase + digits + specials

    rng = secrets.SystemRandom()

    while True:
        pwd = (
            [secrets.choice(uppercase) for _ in range(2)]
            + [secrets.choice(lowercase) for _ in range(2)]
            + [secrets.choice(digits) for _ in range(3)]
            + [secrets.choice(specials) for _ in range(2)]
            + [secrets.choice(all_chars) for _ in range(length - 9)]
        )
        rng.shuffle(pwd)
        result = "".join(pwd)

        if (
            sum(c.isupper() for c in result) >= 2
            and sum(c.islower() for c in result) >= 2
            and sum(c.isdigit() for c in result) >= 3
            and sum(c in "@#$%^&*!?+-" for c in result) >= 2
        ):
            return result
