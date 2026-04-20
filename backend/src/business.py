from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class BusinessResult:
    taux_participation: float
    taux_gaspillage: float
    alertes: list[str]
    message: str


def _generate_alertes(
    taux_participation: float,
    taux_gaspillage: float,
    is_ferie: bool,
    is_vacances: bool,
) -> list[str]:
    alertes: list[str] = []

    if is_ferie:
        alertes.append("Jour férié: participation fortement réduite attendue.")
    elif is_vacances:
        alertes.append("Période de vacances scolaires: participation réduite attendue.")

    if taux_participation < 0.15:
        alertes.append("Participation très faible prévue (<15%). Réduire les quantités produites.")
    elif taux_participation < 0.50:
        alertes.append("Participation modérée prévue (<50%). Adapter la production en conséquence.")
    elif taux_participation > 0.90:
        alertes.append("Forte participation prévue (>90%). S'assurer d'une capacité suffisante.")

    if taux_gaspillage > 0.40:
        alertes.append("Risque élevé de gaspillage (>40%). Envisager une réduction de production.")
    elif taux_gaspillage > 0.25:
        alertes.append("Taux de gaspillage modéré prévu (>25%). Surveiller la production.")

    if not alertes:
        alertes.append("Situation nominale: pas d'alerte particulière.")

    return alertes


def build_business_result(
    taux_participation: float,
    taux_gaspillage: float,
    secteur: int = 1,
    is_ferie: bool = False,
    is_vacances: bool = False,
) -> BusinessResult:
    taux_participation = float(max(0.0, min(1.0, taux_participation)))
    taux_gaspillage = float(max(0.0, min(1.0, taux_gaspillage)))

    alertes = _generate_alertes(taux_participation, taux_gaspillage, is_ferie, is_vacances)

    message = (
        f"Secteur {secteur} — "
        f"Participation prévue: {taux_participation*100:.1f}% | "
        f"Gaspillage estimé: {taux_gaspillage*100:.1f}%."
    )

    return BusinessResult(
        taux_participation=taux_participation,
        taux_gaspillage=taux_gaspillage,
        alertes=alertes,
        message=message,
    )
