"""Offline PyMuPDF experiment. CLI emits counts only, never course text."""
import re
import sys
from collections import defaultdict
from pathlib import Path

import pymupdf

PERIOD = re.compile(r"(\d{1,2})-(\d{1,2})节")


def grid(path):
    cells = defaultdict(list)
    with pymupdf.open(path) as doc:
        # Reuse weekday coordinates across page breaks and merged cells.
        header = doc[0].find_tables().tables[0].rows[1].cells[2:]
        assert len(header) == 7 and all(header)
        for page in doc:
            columns = [[] for _ in header]
            chars = (c for b in page.get_text("rawdict")["blocks"] for line in b.get("lines", [])
                     for span in line["spans"] for c in span["chars"])
            for char in chars:
                word = pymupdf.Rect(char["bbox"]) * page.rotation_matrix
                x = (word[0] + word[2]) / 2
                for column, bounds in zip(columns, header):
                    if bounds[0] <= x < bounds[2]:
                        column.append(char["c"].strip())
                        break
            count = 0
            for day, column in enumerate(columns, 1):
                for match in PERIOD.finditer("".join(column)):
                    start, end = map(int, match.groups())
                    assert 1 <= start <= end <= 12
                    cells[day, start, end].append(page.number + 1)
                    count += 1
            # Check against the independent PDF text stream for dropped markers.
            expected = len(PERIOD.findall("".join(page.get_text().split())))
            if count != expected:
                raise ValueError((page.number + 1, count, expected))
    return cells


if __name__ == "__main__":
    for index, path in enumerate(sorted(Path(sys.argv[1]).glob("*课表.pdf")), 1):
        result = grid(path)
        assert result
        print(index, "slots", len(result), "markers", sum(map(len, result.values())))
