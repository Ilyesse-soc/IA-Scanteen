from __future__ import annotations

from functools import lru_cache

from src.config import PATHS
from src.predict import load_artifact, predict_from_dict

from backend.models.prediction import Prediction
from backend.repositories.prediction_repository import PredictionRepository
from backend.schemas.prediction import PredictionRequest, PredictionResponse


class ModelUnavailableError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _get_artifact() -> dict:
    return load_artifact(PATHS.model_path)


class PredictionService:
    def __init__(self, repository: PredictionRepository) -> None:
        self._repository = repository

    def create_prediction(self, request: PredictionRequest) -> PredictionResponse:
        try:
            artifact = _get_artifact()
        except FileNotFoundError as exc:
            raise ModelUnavailableError(
                "Modèle ML introuvable. Lancez `python main.py --train` pour entraîner le modèle."
            ) from exc

        user_input = {
            "date": request.date.isoformat() if request.date else None,
            "secteur": request.secteur,
            "temperature": request.temperature,
            "humidite": request.humidite,
            "vent": request.vent,
            "code_plat": request.code_plat,
            "code_entree": request.code_entree or "",
            "code_dessert": request.code_dessert or "",
            "plat": request.plat or "",
            "is_ferie": request.is_ferie,
            "is_vacances": request.is_vacances,
        }

        result = predict_from_dict(artifact=artifact, user_input=user_input)

        record = Prediction(
            date_service=request.date,
            secteur=request.secteur,
            temperature=request.temperature,
            humidite=request.humidite,
            vent=request.vent,
            code_plat=request.code_plat,
            code_entree=request.code_entree,
            code_dessert=request.code_dessert,
            is_ferie=request.is_ferie,
            is_vacances=request.is_vacances,
            taux_participation_predit=result["taux_participation_predit"],
            taux_gaspillage_predit=result["taux_gaspillage_predit"],
        )
        self._repository.create(record)

        return PredictionResponse(
            taux_participation_predit=result["taux_participation_predit"],
            taux_gaspillage_predit=result["taux_gaspillage_predit"],
            alertes=result["alertes"],
            message=result["message"],
        )
