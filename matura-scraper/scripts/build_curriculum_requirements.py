from __future__ import annotations

import sys

from matura_scraper.curriculum import collect_curriculum_requirements


def main() -> int:
    try:
        result = collect_curriculum_requirements()
    except FileNotFoundError as exc:
        sys.stderr.write(f"{exc}\n")
        return 1

    sys.stdout.write(
        "Wrote "
        f"{result.bundle.summary['requirements_total']} curriculum requirements to "
        f"{result.output_path}\n"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
