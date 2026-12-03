"""Spellings that make a voice say our words correctly. The first is the same as in src/lib/speech.ts."""
import re

WORDS = [
    (r"Inovaare", "Innov air"), (r"Elavate", "Elevate"), (r"\bNOVI\b", "Novee"),
    (r"\bPre-Del\b", "Pre-Dell"), (r"\bDO Task\b", "D.O. Task"),
    (r"\bCAPs\b", "caps"), (r"\bCAP\b", "cap"), (r" – ", ", "),
]


def spoken(text):
    for pattern, say in WORDS:
        text = re.sub(pattern, say, text)
    return text
