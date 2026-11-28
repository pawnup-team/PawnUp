"""Tests for check_citations.py, run with: python -m unittest discover scripts"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from check_citations import check_text

FILE = "backend/pawnup/domain/rating_eligibility.py"
LINES = (
    (Path(__file__).resolve().parent.parent / FILE)
    .read_text(encoding="utf-8")
    .splitlines()
)
DEF = next(
    i for i, line in enumerate(LINES, start=1) if line.startswith("def changes_ratings")
)
GOOD = f"`changes_ratings` ([rating_eligibility.py:{DEF}]({FILE}#L{DEF}))"


class LineLinks(unittest.TestCase):
    def test_a_correct_citation_passes(self):
        self.assertEqual(check_text("DESIGN.md", f"R1 lives in {GOOD}."), [])

    def test_a_symbol_a_line_or_two_below_the_cited_line_passes(self):
        text = f"`Participant` ([rating_eligibility.py:{DEF - 8}]({FILE}#L{DEF - 8}))"
        self.assertTrue(any("class Participant" in l for l in LINES[DEF - 9 : DEF - 6]))
        self.assertEqual(check_text("DESIGN.md", text), [])

    def test_a_symbol_that_moved_away_from_the_cited_line_fails(self):
        broken = GOOD.replace(f":{DEF}]", f":{DEF + 5}]").replace(
            f"#L{DEF}", f"#L{DEF + 5}"
        )
        [error] = check_text("DESIGN.md", broken)
        self.assertIn("`changes_ratings` is not on", error)

    def test_a_missing_file_fails(self):
        [error] = check_text("DESIGN.md", "`x` ([gone.py:1](backend/gone.py#L1))")
        self.assertIn("backend/gone.py does not exist", error)

    def test_a_line_beyond_the_end_fails(self):
        [error] = check_text(
            "TESTING.md", f"`x` ([rating_eligibility.py:999]({FILE}#L999))"
        )
        self.assertIn("cited L999", error)

    def test_link_text_must_name_the_same_line(self):
        [error] = check_text(
            "DESIGN.md", GOOD.replace(f".py:{DEF}]", f".py:{DEF + 1}]")
        )
        self.assertIn("does not name", error)

    def test_design_and_testing_need_a_symbol_but_readme_does_not(self):
        bare = f"[rating_eligibility.py:{DEF}]({FILE}#L{DEF})"
        self.assertIn("has no `symbol`", check_text("TESTING.md", bare)[0])
        self.assertEqual(check_text("README.md", bare), [])


class PlainCitations(unittest.TestCase):
    def test_a_plain_path_line_is_checked_for_existence_and_range(self):
        self.assertEqual(check_text("README.md", f"see {FILE}:{DEF}"), [])
        self.assertIn("cited :999", check_text("README.md", f"see {FILE}:999")[0])
        self.assertIn(
            "does not exist", check_text("README.md", "see backend/nope.py:3")[0]
        )


class NamedInCodeAt(unittest.TestCase):
    HEADER = "| Term | Definition | Aliases to avoid | Named in code at |\n|---|---|---|---|\n"

    def row(self, cell):
        return check_text(
            "UBIQUITOUS_LANGUAGE.md", self.HEADER + f"| **X** | d | a | {cell} |"
        )

    def test_symbols_found_in_their_own_parts_file_pass(self):
        cell = f"`changes_ratings`, `Participant.is_guest` in `{FILE}`; `Clock` in `backend/pawnup/domain/clock.py`"
        self.assertEqual(self.row(cell), [])

    def test_a_deliberately_broken_symbol_fails(self):
        [error] = self.row(f"`changes_rating_typo` in `{FILE}`")
        self.assertIn("`changes_rating_typo` not found", error)

    def test_a_symbol_is_looked_up_only_in_the_files_of_its_part(self):
        errors = self.row(
            f"`Clock` in `{FILE}`; `changes_ratings` in `backend/pawnup/domain/clock.py`"
        )
        self.assertEqual(len(errors), 2)
        self.assertIn("`Clock` not found", errors[0])
        self.assertIn("`changes_ratings` not found", errors[1])

    def test_a_missing_path_fails_and_planned_terms_are_skipped(self):
        self.assertIn("does not exist", self.row("`Thing` in `src/lib/gone.ts`")[0])
        self.assertEqual(self.row("*planned*"), [])


class SymbolDashPathLine(unittest.TestCase):
    """The course's style: `symbol` — `path:line`."""

    def test_a_symbol_on_its_cited_line_passes(self):
        self.assertEqual(
            check_text("UBIQUITOUS_LANGUAGE.md", f"`changes_ratings` — `{FILE}:{DEF}`"),
            [],
        )

    def test_a_dotted_symbol_is_checked_by_its_last_part(self):
        text = f"`rating_eligibility.changes_ratings` — `{FILE}:{DEF}`"
        self.assertEqual(check_text("UBIQUITOUS_LANGUAGE.md", text), [])

    def test_a_symbol_that_is_not_on_the_cited_line_fails(self):
        [error] = check_text(
            "UBIQUITOUS_LANGUAGE.md", f"`changes_ratings` — `{FILE}:1`"
        )
        self.assertIn("`changes_ratings` is not on", error)

    def test_a_line_out_of_range_or_a_missing_file_fails(self):
        self.assertIn("cited :999", check_text("README.md", f"`x` — `{FILE}:999`")[0])
        self.assertIn(
            "does not exist", check_text("README.md", "`x` — `backend/gone.py:1`")[0]
        )

    def test_inside_a_named_in_code_at_cell_it_is_checked_once(self):
        header = "| Term | Definition | Aliases to avoid | Named in code at |\n|---|---|---|---|\n"
        good = header + f"| **X** | d | a | `changes_ratings` — `{FILE}:{DEF}` |"
        bad = header + f"| **X** | d | a | `changes_ratings` — `{FILE}:1` |"
        self.assertEqual(check_text("UBIQUITOUS_LANGUAGE.md", good), [])
        self.assertEqual(len(check_text("UBIQUITOUS_LANGUAGE.md", bad)), 1)


if __name__ == "__main__":
    unittest.main()
