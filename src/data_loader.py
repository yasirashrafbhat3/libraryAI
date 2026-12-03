from typing import Union, IO
import pandas as pd

REQUIRED_COLUMNS = ["book_id", "title", "author", "subject", "description"]
OPTIONAL_COLUMNS = ["publication_year", "publisher", "availability"]


class CatalogueValidationError(Exception):
    """Raised when an uploaded CSV catalogue fails schema validation."""
    pass


def load_and_clean_catalogue(source: Union[str, IO]) -> pd.DataFrame:
    """
    Loads a CSV book catalogue from a file path or file-like object,
    validates required columns, normalizes text, and handles missing values.
    """
    try:
        df = pd.read_csv(source)
    except Exception as exc:
        raise CatalogueValidationError(f"Failed to read CSV file: {exc}") from exc

    if df.empty:
        raise CatalogueValidationError("The supplied CSV catalogue is empty.")

    df.columns = [col.strip().lower() for col in df.columns]

    missing_cols = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing_cols:
        raise CatalogueValidationError(
            f"Missing required columns: {', '.join(missing_cols)}. "
            f"Expected at least: {', '.join(REQUIRED_COLUMNS)}"
        )

    for col in OPTIONAL_COLUMNS:
        if col not in df.columns:
            df[col] = None

    df = df.dropna(subset=["book_id", "title", "description"]).copy()

    text_cols = ["book_id", "title", "author", "subject", "publisher", "description"]
    for col in text_cols:
        df[col] = df[col].fillna("Unknown").astype(str).str.strip()

    df["availability"] = (
        df["availability"]
        .fillna("Not specified in catalogue")
        .astype(str)
        .str.strip()
        .replace({
            "": "Not specified in catalogue",
            "nan": "Not specified in catalogue",
            "None": "Not specified in catalogue",
        })
    )

    df["publication_year"] = pd.to_numeric(df["publication_year"], errors="coerce").astype("Int64")
    df = df.drop_duplicates(subset=["book_id"], keep="first").reset_index(drop=True)

    return df
