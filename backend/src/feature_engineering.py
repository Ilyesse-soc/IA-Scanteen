from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from src.config import (
    DATE_COL,
    SECTOR_COL,
    TARGET_GASPILLAGE,
    TARGET_PARTICIPATION,
    TEMP_COL,
    HUMIDITY_COL,
    WIND_COL,
    RAW_DATE_COL,
    RAW_SECTOR_COL,
    RAW_COMMENT_WEEK_COL,
    RAW_COMMENT_DAY_COL,
    RAW_TARGET_PARTICIPATION,
    RAW_TARGET_GASPILLAGE,
    RAW_TEMP_COL,
    RAW_HUMIDITY_COL,
    RAW_WIND_COL,
    RAW_ATTENTE_COL,
    RAW_ALLERGIES_COL,
    RAW_CODE_PLAT_COL,
    RAW_PLAT_COL,
    RAW_CODE_ENTREE_COL,
    RAW_CODE_DESSERT_COL,
    RAW_CODE_LEGUMES_COL,
    RAW_CODE_LAITAGE_COL,
    RAW_CODE_GOUTER_COL,
)


# Keywords identifying fish dishes in the Plat column
_FISH_KEYWORDS = [
    "poisson", "lieu", "saumon", "thon", "filet de",
    "merlu", "hareng", "cabillaud", "dorade", "truite",
    "crevette", "sole",
]
# Keywords identifying pork/beef/lamb/veal
_MEAT_KEYWORDS = [
    "porc", "boeuf", "bœuf", "agneau", "veau", "steak", "rôti",
    "saucisse", "jambon", "lardons", "bolognaise", "lasagne",
]
# Keywords for poultry
_POULTRY_KEYWORDS = ["poulet", "dinde", "canard", "volaille"]
# Keywords for veg dishes (no meat/fish)
_VEG_KEYWORDS = ["omelette", "végétal", "paëlla aux légumes", "légumes", "timbale"]
# Main meal codes that carry meaningful context
_MAIN_CODES = {"VBF", "VPF", "PLC", "AB", "EBR", "BBC", "FLS"}


@dataclass(frozen=True)
class FeatureSpec:
    date_col: str = DATE_COL
    group_col: str = SECTOR_COL
    target_participation: str = TARGET_PARTICIPATION
    target_gaspillage: str = TARGET_GASPILLAGE


def load_and_clean_raw(path: str | None = None) -> pd.DataFrame:
    from src.config import PATHS

    if path is None:
        path = str(PATHS.raw_data_path)

    df = pd.read_csv(path, encoding="utf-8")

    rename_map = {
        RAW_DATE_COL: DATE_COL,
        RAW_SECTOR_COL: SECTOR_COL,
        RAW_COMMENT_WEEK_COL: "commentaire_semaine",
        RAW_COMMENT_DAY_COL: "commentaire_jour",
        RAW_TARGET_PARTICIPATION: TARGET_PARTICIPATION,
        RAW_TARGET_GASPILLAGE: TARGET_GASPILLAGE,
        RAW_TEMP_COL: TEMP_COL,
        RAW_HUMIDITY_COL: HUMIDITY_COL,
        RAW_WIND_COL: WIND_COL,
        RAW_ATTENTE_COL: "attente_moyenne",
        RAW_ALLERGIES_COL: "allergies",
        RAW_CODE_PLAT_COL: "code_plat_raw",
        RAW_PLAT_COL: "plat",
        RAW_CODE_ENTREE_COL: "code_entree_raw",
        RAW_CODE_DESSERT_COL: "code_dessert",
        RAW_CODE_LEGUMES_COL: "code_legumes",
        RAW_CODE_LAITAGE_COL: "code_laitage",
        RAW_CODE_GOUTER_COL: "code_gouter",
    }
    df = df.rename(columns={k: v for k, v in rename_map.items() if k in df.columns})

    df[DATE_COL] = pd.to_datetime(df[DATE_COL], errors="coerce")
    df[SECTOR_COL] = pd.to_numeric(df[SECTOR_COL], errors="coerce").astype("Int64")
    df[TARGET_PARTICIPATION] = pd.to_numeric(df[TARGET_PARTICIPATION], errors="coerce")
    df[TARGET_GASPILLAGE] = pd.to_numeric(df[TARGET_GASPILLAGE], errors="coerce")
    df[TEMP_COL] = pd.to_numeric(df[TEMP_COL], errors="coerce")
    df[HUMIDITY_COL] = pd.to_numeric(df[HUMIDITY_COL], errors="coerce")
    df[WIND_COL] = pd.to_numeric(df[WIND_COL], errors="coerce")

    # Drop rows without a valid date or target
    df = df.dropna(subset=[DATE_COL, TARGET_PARTICIPATION])
    df = df.reset_index(drop=True)
    return df


def _extract_primary_code(raw_code: str) -> str:
    """Take the first meaningful code from a comma/slash-separated code string."""
    if not isinstance(raw_code, str) or not raw_code.strip():
        return "INCONNU"
    # Split on comma, slash or space
    parts = [p.strip() for p in raw_code.replace("/", ",").split(",")]
    for part in parts:
        part = part.strip().upper()
        if part in _MAIN_CODES:
            return part
    # Return first non-empty token
    first = parts[0].strip().upper()
    return first if first else "INCONNU"


def _contains_keywords(text: str, keywords: list[str]) -> bool:
    if not isinstance(text, str):
        return False
    text_lower = text.lower()
    return any(kw in text_lower for kw in keywords)


def add_calendar_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    dt = pd.to_datetime(out[DATE_COL], errors="coerce")

    jour_map = {0: "Lundi", 1: "Mardi", 2: "Mercredi", 3: "Jeudi", 4: "Vendredi", 5: "Samedi", 6: "Dimanche"}
    out["jour_semaine"] = dt.dt.dayofweek.map(jour_map)
    out["mois"] = dt.dt.month.astype("Int64")
    out["semaine_annee"] = dt.dt.isocalendar().week.astype("Int64")
    out["trimestre"] = dt.dt.quarter.astype("Int64")

    comment = out.get("commentaire_semaine", pd.Series([""] * len(out)))
    comment_str = comment.fillna("").str.upper()
    out["is_ferie"] = comment_str.str.contains("FERIE").astype(int)
    out["is_vacances"] = comment_str.str.contains("VACANCES").astype(int)

    return out


def add_menu_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()

    # Primary meal code (first meaningful code)
    code_plat_raw = out.get("code_plat_raw", pd.Series([""] * len(out))).fillna("")
    out["code_plat"] = code_plat_raw.apply(_extract_primary_code)

    # Binary menu flags
    plat_text = out.get("plat", pd.Series([""] * len(out))).fillna("")
    out["has_poisson"] = plat_text.apply(lambda x: int(_contains_keywords(x, _FISH_KEYWORDS)))
    out["has_viande"] = (
        code_plat_raw.str.upper().str.contains("VBF|VPF", na=False)
        | plat_text.apply(lambda x: int(_contains_keywords(x, _MEAT_KEYWORDS)))
    ).astype(int)
    out["has_poulet"] = (
        code_plat_raw.str.upper().str.contains("PLC", na=False)
        | plat_text.apply(lambda x: int(_contains_keywords(x, _POULTRY_KEYWORDS)))
    ).astype(int)
    out["has_bio"] = code_plat_raw.str.upper().str.contains("AB", na=False).astype(int)

    # Simplified entry code
    code_entree_raw = out.get("code_entree_raw", pd.Series([""] * len(out))).fillna("")
    out["code_entree"] = code_entree_raw.apply(_extract_primary_code)

    # Dessert code simplified
    code_dessert = out.get("code_dessert", pd.Series([""] * len(out))).fillna("")
    out["code_dessert_clean"] = code_dessert.apply(_extract_primary_code)

    return out


def add_weather_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()

    def _temp_cat(t: float) -> str:
        if pd.isna(t):
            return "inconnu"
        if t < 8:
            return "froid"
        if t < 18:
            return "frais"
        if t < 25:
            return "doux"
        return "chaud"

    temp = out.get(TEMP_COL, pd.Series([np.nan] * len(out)))
    humidity = out.get(HUMIDITY_COL, pd.Series([np.nan] * len(out)))

    out["temp_cat"] = temp.apply(_temp_cat)
    out["is_humid"] = (pd.to_numeric(humidity, errors="coerce") > 75).astype(int)
    out["is_vent_fort"] = (pd.to_numeric(out.get(WIND_COL, pd.Series([0.0] * len(out))), errors="coerce") > 6).astype(int)

    return out


def add_lag_features(df: pd.DataFrame, spec: FeatureSpec = FeatureSpec()) -> pd.DataFrame:
    """Lag and rolling features per sector, sorted by date. Shift(1) prevents data leakage.
    At inference time targets are absent — fills NaN (imputed downstream)."""
    out = df.copy()
    out = out.sort_values([spec.group_col, spec.date_col]).reset_index(drop=True)

    if spec.target_participation in out.columns:
        grp_part = out.groupby(spec.group_col)[spec.target_participation]
        out["lag_1_participation"] = grp_part.shift(1)
        out["lag_7_participation"] = grp_part.shift(7)
        out["roll7_participation"] = (
            grp_part.apply(lambda s: s.shift(1).rolling(window=7, min_periods=3).mean())
            .reset_index(level=0, drop=True)
        )
    else:
        out["lag_1_participation"] = np.nan
        out["lag_7_participation"] = np.nan
        out["roll7_participation"] = np.nan

    if spec.target_gaspillage in out.columns:
        grp_gas = out.groupby(spec.group_col)[spec.target_gaspillage]
        out["lag_1_gaspillage"] = grp_gas.shift(1)
        out["roll7_gaspillage"] = (
            grp_gas.apply(lambda s: s.shift(1).rolling(window=7, min_periods=3).mean())
            .reset_index(level=0, drop=True)
        )
    else:
        out["lag_1_gaspillage"] = np.nan
        out["roll7_gaspillage"] = np.nan

    return out


def build_feature_frame(df_raw: pd.DataFrame, spec: FeatureSpec = FeatureSpec()) -> pd.DataFrame:
    df = df_raw.copy()
    df = add_calendar_features(df)
    df = add_menu_features(df)
    df = add_weather_features(df)
    df = add_lag_features(df, spec)
    return df


def split_time_based(
    df: pd.DataFrame,
    date_col: str = DATE_COL,
    test_size: float = 0.2,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    df_sorted = df.sort_values(date_col)
    unique_dates = df_sorted[date_col].dropna().sort_values().unique()
    if len(unique_dates) < 10:
        raise ValueError("Pas assez de dates uniques pour un split temporel.")
    cutoff_idx = int(np.floor((1.0 - test_size) * len(unique_dates)))
    cutoff_date = unique_dates[cutoff_idx]
    train_df = df_sorted[df_sorted[date_col] < cutoff_date].copy()
    test_df = df_sorted[df_sorted[date_col] >= cutoff_date].copy()
    return train_df, test_df
