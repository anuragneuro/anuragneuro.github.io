"""Save a copy of each book's front cover in assets/img/covers/, named by ISBN.

Runs after a book is added or edited (see .github/workflows/book-covers.yml), so the
bookshelf does not need Open Library to be up when someone visits. Books with their own
uploaded cover, and covers already saved, are skipped.
"""
import re
import time
import urllib.request
from pathlib import Path

BOOKS = Path("_books")
COVERS = Path("assets/img/covers")
SOURCE = "https://covers.openlibrary.org/b/isbn/{}-L.jpg?default=false"


def field(text, name):
    match = re.search(rf"^{name}:[ \t]*(.*)$", text, re.MULTILINE)
    value = match.group(1).strip().strip("\"'") if match else ""
    return "" if value == "null" else value


def download(isbn):
    for attempt in range(4):
        if attempt:
            time.sleep(10 * attempt)
        try:
            with urllib.request.urlopen(SOURCE.format(isbn), timeout=30) as reply:
                image = reply.read()
            if image.startswith(b"\xff\xd8") and len(image) > 1000:
                return image
            print(f"{isbn}: the reply was not a usable JPEG")
        except OSError as error:
            print(f"{isbn}: {error}")
    return None


COVERS.mkdir(parents=True, exist_ok=True)
for book in sorted(BOOKS.glob("*.md")):
    front_matter = book.read_text(encoding="utf-8").split("\n---", 1)[0]
    isbn = re.sub(r"[ -]", "", field(front_matter, "isbn"))
    if field(front_matter, "cover") or not re.fullmatch(r"\d{13}|\d{9}[\dXx]", isbn):
        continue
    target = COVERS / f"{isbn}.jpg"
    if target.exists():
        continue
    image = download(isbn)
    if image:
        target.write_bytes(image)
        print(f"{isbn}: saved")
    else:
        print(f"::warning::No cover found for {book.name}. Upload one under Cover image in Pages CMS.")
