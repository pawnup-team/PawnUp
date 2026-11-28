"""Fails if a code citation in the graded documents no longer matches the code.

    python scripts/check_citations.py            # checks the four root documents
    python scripts/check_citations.py FILE...    # checks the given files

Three kinds of citation are checked (the docs say "file:line", so they must stay true):

1. A line link, the convention for DESIGN.md and TESTING.md:
       `changes_ratings` ([rating_eligibility.py:15](backend/pawnup/domain/rating_eligibility.py#L15))
   GitHub shows a clickable `file:line`; the checker reads the symbol in backticks just before
   the link. The file must exist, the line must be in range, the link text must name the same
   line, and the symbol must appear on the cited line or the WINDOW lines after it (a decorator
   or a wrapped signature). In DESIGN.md and TESTING.md a line link without a symbol is an error.
2. A plain `path:line` anywhere: the file must exist and the line must be in range.
3. A symbol citation, the course's ubiquitous-language style:
       `changes_ratings` — `backend/pawnup/domain/rating_eligibility.py:15`
   The file must exist, the line must be in range, and the symbol (its last dotted part) must
   appear on the cited line or the WINDOW lines after it.
4. A "Named in code at" cell (UBIQUITOUS_LANGUAGE.md): in each `;`-separated part, every cited
   path must exist and every `symbol` not cited in style 3 must appear in one of the files cited in
   that part.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCUMENTS = ["README.md", "UBIQUITOUS_LANGUAGE.md", "DESIGN.md", "TESTING.md"]
STRICT = {"DESIGN.md", "TESTING.md"}  # where every line link must carry a symbol
WINDOW = 2  # lines after the cited one where the symbol may still appear

_PATH = r"[\w.\-\[\]]+(?:/[\w.\-\[\]]+)+\.\w+"
LINK = re.compile(
    rf"(?:`([^`]+)`\s*\(?\s*)?\[([^\]]+)\]\(({_PATH})#L(\d+)(?:-L(\d+))?\)"
)
PLAIN = re.compile(rf"(?<![\w/#\[])({_PATH}):(\d+)\b")
TICK = re.compile(r"`([^`]+)`")
DASH = re.compile(rf"`([^`]+)`\s*—\s*`({_PATH}):(\d+)`")
IDENT = re.compile(r"^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*$")


def _lines(path: str) -> list[str] | None:
    file = ROOT / path
    return (
        file.read_text(encoding="utf-8", errors="replace").splitlines()
        if file.is_file()
        else None
    )


def check_text(name: str, text: str) -> list[str]:
    errors: list[str] = []
    named_in_code_column: int | None = None
    for number, line in enumerate(text.splitlines(), start=1):
        where = f"{name}:{number}"

        for symbol, label, path, start, end in LINK.findall(line):
            first, last = int(start), int(end or start)
            lines = _lines(path)
            if lines is None:
                errors.append(f"{where}: {path} does not exist")
                continue
            if not 1 <= first <= last <= len(lines):
                errors.append(f"{where}: {path} has {len(lines)} lines, cited L{start}")
                continue
            if not re.search(rf"(^|/){re.escape(Path(path).name)}:{first}\b", label):
                errors.append(
                    f"{where}: link text '{label}' does not name {Path(path).name}:{first}"
                )
            if not symbol:
                if name in STRICT:
                    errors.append(f"{where}: {path}#L{start} has no `symbol` before it")
                continue
            body = "\n".join(lines[first - 1 : last + WINDOW])
            if symbol.split(".")[-1] not in body:
                errors.append(
                    f"{where}: `{symbol}` is not on {path}:{first} (or {WINDOW} lines after)"
                )

        for symbol, path, cited in DASH.findall(line):
            lines = _lines(path)
            first = int(cited)
            if lines is None or not 1 <= first <= len(lines):
                continue  # reported below as a plain path:line
            if symbol.split(".")[-1] not in "\n".join(
                lines[first - 1 : first + WINDOW]
            ):
                errors.append(
                    f"{where}: `{symbol}` is not on {path}:{first} (or {WINDOW} lines after)"
                )

        for path, cited in PLAIN.findall(LINK.sub("", line)):
            lines = _lines(path)
            if lines is None:
                errors.append(f"{where}: {path} does not exist")
            elif not 1 <= int(cited) <= len(lines):
                errors.append(f"{where}: {path} has {len(lines)} lines, cited :{cited}")

        # tables whose header has "Named in code at": check its cells
        if line.startswith("|"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if "Named in code at" in cells:
                named_in_code_column = cells.index("Named in code at")
            elif named_in_code_column is not None and len(cells) > named_in_code_column:
                errors += _check_code_cell(where, cells[named_in_code_column])
        else:
            named_in_code_column = None
    return errors


def _check_code_cell(where: str, cell: str) -> list[str]:
    errors = []
    for part in cell.split(";"):
        part = DASH.sub("", part)  # style-3 citations were checked line by line already
        ticks = TICK.findall(part)
        paths = [
            t
            for t in ticks
            if re.fullmatch(_PATH + r"|[\w.\-]+(?:/[\w.\-\[\]]+)+/?", t)
        ]
        contents = []
        for path in paths:
            target = ROOT / path
            if not target.exists():
                errors.append(f"{where}: {path} does not exist")
            elif target.is_file():
                contents.append(target.read_text(encoding="utf-8", errors="replace"))
        if not contents:
            continue  # nothing to look a symbol up in (e.g. "*planned*", a route, a directory)
        for symbol in (t for t in ticks if t not in paths and IDENT.match(t)):
            if not all(
                any(part_ in c for c in contents) for part_ in symbol.split(".")
            ):
                errors.append(f"{where}: `{symbol}` not found in {', '.join(paths)}")
    return errors


def main(argv: list[str]) -> int:
    names = argv or [d for d in DOCUMENTS if (ROOT / d).is_file()]
    errors = []
    for name in names:
        errors += check_text(Path(name).name, (ROOT / name).read_text(encoding="utf-8"))
    for error in errors:
        print(error)
    print(
        f"checked {', '.join(names)}: {len(errors) or 'no'} broken citation{'s' * (len(errors) != 1)}"
    )
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
