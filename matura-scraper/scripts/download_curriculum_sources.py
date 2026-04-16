from __future__ import annotations

import argparse
import sys

from matura_scraper.curriculum import download_curriculum_pdfs


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="download-curriculum-sources")
    parser.add_argument("--force", action="store_true")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    results = download_curriculum_pdfs(force=args.force)

    for result in results:
        sys.stdout.write(
            f"{result.source_key}: {result.action} {result.path} ({result.detail})\n"
        )
    return 1 if any(result.action == "failed" for result in results) else 0


if __name__ == "__main__":
    raise SystemExit(main())
