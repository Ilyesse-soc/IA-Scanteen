from datetime import date as DateType
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: Optional[DateType] = Field(
        default=None,
        description="Date du service (défaut: aujourd'hui). Utilisée pour extraire jour/mois/semaine.",
    )
    secteur: Literal[1, 2, 3] = Field(description="Secteur de la cantine (1, 2 ou 3).")
    temperature: float = Field(default=12.0, description="Température extérieure en °C.")
    humidite: float = Field(default=65.0, ge=0.0, le=100.0, description="Humidité relative en %.")
    vent: float = Field(default=3.0, ge=0.0, description="Vitesse du vent moyen (m/s ou km/h).")
    code_plat: str = Field(
        default="INCONNU",
        description="Code du plat principal (ex: VBF, VPF, PLC, AB).",
    )
    code_entree: Optional[str] = Field(default=None, description="Code de l'entrée.")
    code_dessert: Optional[str] = Field(default=None, description="Code du dessert.")
    plat: Optional[str] = Field(default=None, description="Intitulé du plat (optionnel, améliore la détection poisson/viande).")
    is_ferie: bool = Field(default=False, description="Jour férié.")
    is_vacances: bool = Field(default=False, description="Période de vacances scolaires.")


class PredictionResponse(BaseModel):
    taux_participation_predit: float = Field(description="Taux de participation prédit (entre 0 et 1).")
    taux_gaspillage_predit: float = Field(description="Taux de gaspillage prédit (entre 0 et 1).")
    alertes: list[str] = Field(description="Liste d'alertes métier.")
    message: str = Field(description="Résumé lisible de la prévision.")
