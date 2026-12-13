"""Коркарди матни тоҷикӣ (бе вобастагӣ аз Django)."""
import re
import unicodedata

# Ҳарфҳои ҳуруфоти кӯҳнаи тоҷикӣ (шрифтҳои Times New Roman Tj ва ғ.), ки дар PDF-ҳо
# ба ҷои ҳарфҳои дурусти тоҷикӣ меоянд.
LEGACY_TAJIK = str.maketrans({
    "њ": "ҳ", "Њ": "Ҳ", "ќ": "қ", "Ќ": "Қ", "ї": "ӣ", "Ї": "Ӣ",
    "љ": "ҷ", "Љ": "Ҷ", "ѓ": "ғ", "Ѓ": "Ғ", "ў": "ӯ", "Ў": "Ӯ",
    "ѐ": "ё", "Ѐ": "Ё",
})

# Барои ҷустуҷӯ: ҳарфҳои махсуси тоҷикӣ ва вариантҳои русии онҳо як хел ҳисоб мешаванд.
SEARCH_FOLD = str.maketrans({
    "ҳ": "х", "қ": "к", "ӣ": "и", "ӯ": "у", "ҷ": "ч", "ғ": "г", "ё": "е",
})


def fix_legacy_tajik(text: str) -> str:
    if not text:
        return ""
    return unicodedata.normalize("NFC", text.translate(LEGACY_TAJIK))


def fold_for_search(text: str) -> str:
    """Матнро барои ҷустуҷӯи ба хатогӣ тобовар омода мекунад."""
    text = fix_legacy_tajik(text).lower().translate(SEARCH_FOLD)
    return re.sub(r"\s+", " ", text).strip()


def normalize_spaces(text: str) -> str:
    return re.sub(r"[ \t ]+", " ", text or "").strip()
