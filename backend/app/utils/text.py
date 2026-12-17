"""Şehir adı normalleştirme: 'İstanbul ', 'istanbul' ve 'ISTANBUL' aynı il sayılır."""
import unicodedata


def normalize_city(value: str) -> str:
    s = str(value).strip().casefold().replace("ı", "i")
    s = "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
    return " ".join(s.split())
