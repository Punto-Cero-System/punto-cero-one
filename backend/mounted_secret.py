"""Read exactly one credential source without disclosing paths or contents."""
from pathlib import Path
import os


def secret(name, minimum=1):
    path = os.getenv(name + "_FILE")
    value = os.getenv(name)
    if path is not None:
        if value is not None or not path.strip():
            raise ValueError("Conflicting credential sources")
        try:
            value = Path(path).read_text(encoding="utf-8").removesuffix("\n")
        except (OSError, UnicodeError):
            raise ValueError("Credential unavailable") from None
    if not value or len(value) < minimum or value.strip() != value or any(c in value for c in "\r\n\x00"):
        raise ValueError("Invalid credential")
    return value
