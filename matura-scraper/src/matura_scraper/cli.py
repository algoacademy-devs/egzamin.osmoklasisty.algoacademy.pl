from __future__ import annotations

import argparse
import json
from collections.abc import Sequence
from pathlib import Path
from statistics import mean
from typing import cast

from pydantic import ValidationError
from rich.console import Console
from rich.table import Table

from matura_scraper.config import (
    DATA_DIR,
    DOWNLOAD_STATUS_PATH,
    PROCESSED_MATURA_DIR,
    DownloadStatus,
    build_source_key,
    collect_download_status,
    get_source,
    list_sources,
    processed_json_path,
    verify_downloads,
    write_download_status_snapshot,
)
from matura_scraper.downloader import download_pdfs
from matura_scraper.extract_arkusz_images import (
    ArkuszImageSource,
    TaskPageCropMode,
    extract_arkusz_embedded_images,
)
from matura_scraper.extract_sprawozdanie_solutions import (
    SprawozdanieSource,
    extract_sprawozdanie_solution_images,
    try_pp_pr_sprawozdanie_split,
)
from matura_scraper.merge_arkusz_informacja_stems import (
    merge_informacja_into_task_stems,
    merge_tasks2_des_into_task_stems,
)
from matura_scraper.pipeline import MaturaPipeline
from matura_scraper.schemas import SubTag, TaskSet
from matura_scraper.validate import validate_task_set

console = Console()

# Auto PP+PR split (one PDF → …/pp/… and …/pr/…) is gated to these years until more layouts are verified.
_SPRAWOZDANIE_AUTO_PP_PR_YEARS: frozenset[int] = frozenset({2020})


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="matura-scraper")
    subparsers = parser.add_subparsers(dest="command", required=True)

    check_downloads = subparsers.add_parser("check-downloads")
    check_downloads.add_argument("--year", type=int)
    check_downloads.add_argument("--level", default="ALL")

    download = subparsers.add_parser("download")
    download.add_argument("--year", type=int)
    download.add_argument("--level", default="ALL")
    download.add_argument("--force", action="store_true")

    download_status = subparsers.add_parser("download-status")
    download_status.add_argument("--year", type=int)
    download_status.add_argument("--level", default="ALL")

    extract = subparsers.add_parser("extract")
    extract.add_argument("--year", type=int, required=True)
    extract.add_argument("--level", default="PP")

    run = subparsers.add_parser("run")
    run_target = run.add_mutually_exclusive_group(required=True)
    run_target.add_argument("--year", type=int)
    run_target.add_argument("--all", action="store_true")
    run.add_argument("--level", default="PP")

    validate = subparsers.add_parser("validate")
    validate.add_argument("--year", type=int, required=True)
    validate.add_argument("--level", default="PP")

    img = subparsers.add_parser(
        "extract-arkusz-images",
        help=("Extract per-task stem PNGs (and optional embedded rasters or diagram-only crops) from the arkusz PDF."),
    )
    img.add_argument(
        "--tasks-json",
        type=Path,
        required=True,
        help="Task set JSON (e.g. matura-app/src/data/tasks/pr_2020.json)",
    )
    img.add_argument(
        "--out-dir",
        type=Path,
        default=None,
        help="Output folder (default: matura-scraper/data/assets/matura/<level>/<year>/arkusz-images)",
    )
    img.add_argument("--pdf", type=Path, default=None, help="Override arkusz PDF path (else URL from JSON)")
    img.add_argument("--force", action="store_true", help="Overwrite existing image files")
    img.add_argument(
        "--render-task-pages",
        action="store_true",
        help="Also save each task's arkusz page as PNG (vectors/diagrams); CKE PDFs often have few embedded rasters",
    )
    img.add_argument("--dpi", type=int, default=160, help="DPI for --render-task-pages (default 160)")
    img.add_argument(
        "--task-page-crop",
        choices=["full", "content", "figure"],
        default="content",
        help="With --render-task-pages: full page, task stem (text+figure+options), or diagram-only crop",
    )
    img.add_argument(
        "--full-page-render",
        action="store_true",
        help="Shorthand for --task-page-crop full (wins if set together with --task-page-crop)",
    )
    img.add_argument(
        "--render-task-figures",
        action="store_true",
        help=(
            "Save diagram-only images as {year}_task<n>_figure.png "
            "(embedded bitmap if any, else vector bounds inside stem)"
        ),
    )
    img.add_argument(
        "--task-page-top-trim-px",
        type=int,
        default=15,
        metavar="N",
        help="With --render-task-pages: trim N pixels from image top after clip (default 15; 0 = off)",
    )
    img.add_argument(
        "--task-page-bottom-trim-px",
        type=int,
        default=15,
        metavar="N",
        help="With --render-task-pages: trim N pixels from image bottom after clip (default 15; 0 = off)",
    )
    img.add_argument(
        "--include-embedded-rasters",
        action="store_true",
        help=(
            "Export every PDF-embedded image (e.g. {year}_page1_img00.png, {year}_tasks_1-2_img00.png). "
            "Omit for output limited to per-task files from --render-task-pages / --render-task-figures only."
        ),
    )
    img.add_argument(
        "--no-merge-informacja-stems",
        action="store_true",
        help=(
            "With --render-task-pages: do not stack *tasks_des* informacja PNGs on top of per-task "
            "stem PNGs after export (default is to merge in place)."
        ),
    )
    img.add_argument(
        "--no-merge-tasks2-des-stems",
        action="store_true",
        help=(
            "With --render-task-pages: do not stack *tasks2_des* parent-stem PNGs on top of "
            "matching subtask *task* stems (e.g. 12.1, 12.2) after export."
        ),
    )

    merge_inf = subparsers.add_parser(
        "merge-informacja-stems",
        help="Stack *tasks_des* informacja PNGs on top of matching per-task *task*_page*.png in a folder.",
    )
    merge_inf.add_argument(
        "--dir",
        type=Path,
        required=True,
        help="arkusz-images directory (e.g. data/assets/matura/pp/2020/arkusz-images)",
    )

    merge_t2 = subparsers.add_parser(
        "merge-tasks2-des-stems",
        help="Stack *tasks2_des* parent PNGs on top of subtask *task* stems (12.1, 12.2, …) in a folder.",
    )
    merge_t2.add_argument(
        "--dir",
        type=Path,
        required=True,
        help="arkusz-images directory (e.g. data/assets/matura/pp/2025/arkusz-images)",
    )

    sol = subparsers.add_parser(
        "extract-sprawozdanie-solutions",
        help="Handwritten solution PNGs per „Przykład” from pdf_urls.sprawozdanie ({year}__{pp|pr}__{task}__{n}_{NN})",
    )
    sol.add_argument(
        "--tasks-json",
        type=Path,
        required=True,
        help="Task set JSON with year, level, pdf_urls.sprawozdanie",
    )
    sol.add_argument(
        "--out-dir",
        type=Path,
        default=None,
        help="Output folder: single-level default data/assets/matura/<level>/<year>/sprawozdanie; "
        "PP+PR split (auto when pp_*.json and pr_*.json are siblings) uses this as matura root "
        "(default data/assets/matura) → …/pp/<year>/sprawozdanie and …/pr/<year>/sprawozdanie",
    )
    sol.add_argument(
        "--single-level",
        action="store_true",
        help="Only the level in --tasks-json (skip automatic PP+PR split when pp_/pr_ pair exists)",
    )
    sol.add_argument(
        "--both-levels",
        action="store_true",
        help=argparse.SUPPRESS,
    )
    sol.add_argument("--pdf", type=Path, default=None, help="Override sprawozdanie PDF path")
    sol.add_argument("--force", action="store_true", help="Overwrite existing PNGs")
    sol.add_argument("--dpi", type=int, default=160, help="Raster DPI (default 160)")

    subparsers.add_parser("stats")
    return parser


def _print_missing_downloads(year: int | None, level: str) -> int:
    missing = verify_downloads(year, level)
    _try_write_download_status_snapshot(collect_download_status(year, level))
    if not missing:
        console.print("[green]All required PDFs are present.[/green]")
        return 0

    table = Table(title="Missing PDFs")
    table.add_column("Source")
    table.add_column("Kind")
    table.add_column("Expected Path")
    table.add_column("Download URL")
    for item in missing:
        table.add_row(item.source_key, item.pdf_kind, str(item.expected_path), item.url)
    console.print(table)
    return 1


def _try_write_download_status_snapshot(statuses: list[DownloadStatus]) -> Path | None:
    try:
        return write_download_status_snapshot(statuses)
    except OSError as exc:
        console.print(f"[yellow]Could not write download status snapshot to {DOWNLOAD_STATUS_PATH}: {exc}[/yellow]")
        return None


def _print_download_status(year: int | None, level: str) -> int:
    statuses = collect_download_status(year, level)
    snapshot_path = _try_write_download_status_snapshot(statuses)

    summary = Table(title="Download Summary")
    summary.add_column("Metric")
    summary.add_column("Value")
    summary.add_row("Snapshot", str(snapshot_path) if snapshot_path is not None else "not written")
    summary.add_row("Files total", str(len(statuses)))
    summary.add_row("Files present", str(sum(1 for status in statuses if status.exists)))
    summary.add_row("Files missing", str(sum(1 for status in statuses if not status.exists)))
    console.print(summary)

    table = Table(title="PDF Status")
    table.add_column("Source")
    table.add_column("Kind")
    table.add_column("Status")
    table.add_column("Size")
    table.add_column("Path")
    for status in statuses:
        table.add_row(
            status.source_key,
            status.pdf_kind,
            "present" if status.exists else "missing",
            str(status.size_bytes) if status.size_bytes is not None else "-",
            str(status.expected_path),
        )
    console.print(table)
    return 0


def _load_task_set(path: Path) -> TaskSet:
    payload = json.loads(path.read_text(encoding="utf-8"))
    return TaskSet.model_validate(payload)


def _print_warnings(warnings: list[str]) -> None:
    if not warnings:
        console.print("[green]No validation warnings.[/green]")
        return
    for warning in warnings:
        console.print(f"[yellow]- {warning}[/yellow]")


def _handle_extract(year: int, level: str) -> int:
    if _print_missing_downloads(year, level) != 0:
        return 1
    pipeline = MaturaPipeline()
    source = get_source(year, level)
    bundle = pipeline.extract(source)
    console.print(
        f"Extracted {len(bundle.sprawozdanie_tasks)} report tasks, "
        f"{len(bundle.arkusz_tasks)} arkusz tasks, and {len(bundle.answers)} answers."
    )
    return 0


def _handle_run(year: int | None, level: str, run_all: bool) -> int:
    pipeline = MaturaPipeline()
    normalized_level = level.upper()
    if run_all:
        sources = [source for _, source in list_sources()]
        if normalized_level != "ALL":
            sources = [source for source in sources if source.level == normalized_level]
    elif year is not None:
        sources = [get_source(year, level)]
    else:
        sources = []

    exit_code = 0
    for source in sources:
        if verify_downloads(source.year, source.level):
            console.print(
                f"[yellow]Skipping {build_source_key(source.year, source.level)} because PDFs are missing.[/yellow]"
            )
            exit_code = 1
            continue
        result = pipeline.run(source, write_output=True)
        console.print(
            f"Wrote {result.task_set.task_count} tasks to "
            f"{result.output_path if result.output_path is not None else 'N/A'}"
        )
        _print_warnings(result.warnings)
    return exit_code


def _handle_validate(year: int, level: str) -> int:
    source = get_source(year, level)
    output_path = processed_json_path(source)
    if output_path.exists():
        task_set = _load_task_set(output_path)
        warnings = validate_task_set(
            task_set,
            expected_task_count=source.expected_task_count,
            expected_total_points=source.expected_total_points,
        )
        _print_warnings(warnings)
        return 0

    if _print_missing_downloads(year, level) != 0:
        return 1

    result = MaturaPipeline().run(source, write_output=False)
    _print_warnings(result.warnings)
    return 0


def _handle_download(year: int | None, level: str, force: bool) -> int:
    results = download_pdfs(year, level, force=force)
    snapshot_path = _try_write_download_status_snapshot(collect_download_status(year, level))

    table = Table(title="Download Results")
    table.add_column("Source")
    table.add_column("Kind")
    table.add_column("Action")
    table.add_column("Detail")
    table.add_column("Path")
    for result in results:
        table.add_row(
            result.source_key,
            result.pdf_kind,
            result.action,
            result.detail,
            str(result.path),
        )
    console.print(table)
    if snapshot_path is not None:
        console.print(f"Status snapshot written to {snapshot_path}")
    return 1 if any(result.action == "failed" for result in results) else 0


def _handle_extract_arkusz_images(
    tasks_json: Path,
    out_dir: Path | None,
    pdf: Path | None,
    force: bool,
    include_embedded_rasters: bool,
    render_task_pages: bool,
    merge_informacja_into_stems: bool,
    merge_tasks2_des_into_stems: bool,
    dpi: int,
    full_page_render: bool,
    task_page_crop: str,
    render_task_figures: bool,
    task_page_top_trim_px: int,
    task_page_bottom_trim_px: int,
) -> int:
    if not tasks_json.is_file():
        console.print(f"[red]Not found: {tasks_json}[/red]")
        return 1
    if not include_embedded_rasters and not render_task_pages and not render_task_figures:
        console.print(
            "[red]Nothing to export: add --render-task-pages and/or --render-task-figures, "
            "or use --include-embedded-rasters.[/red]"
        )
        return 1
    source = ArkuszImageSource.from_json_path(tasks_json)
    level_lc = source.level.lower()
    resolved_out = (
        out_dir
        if out_dir is not None
        else DATA_DIR / "assets" / "matura" / level_lc / str(source.year) / "arkusz-images"
    )
    crop_mode: TaskPageCropMode = cast(TaskPageCropMode, "full" if full_page_render else task_page_crop)
    extract_arkusz_embedded_images(
        source,
        resolved_out,
        pdf_path=pdf,
        force=force,
        export_embedded_rasters=include_embedded_rasters,
        render_task_pages=render_task_pages,
        render_task_figures=render_task_figures,
        render_dpi=dpi,
        task_page_crop=crop_mode,
        render_task_page_top_trim_px=max(0, task_page_top_trim_px),
        render_task_page_bottom_trim_px=max(0, task_page_bottom_trim_px),
        merge_informacja_into_stems=merge_informacja_into_stems,
        merge_tasks2_des_into_stems=merge_tasks2_des_into_stems,
    )
    console.print(f"Output directory: {resolved_out}")
    return 0


def _handle_extract_sprawozdanie_solutions(
    tasks_json: Path,
    out_dir: Path | None,
    pdf: Path | None,
    force: bool,
    dpi: int,
    single_level: bool,
    both_levels: bool,
) -> int:
    if not tasks_json.is_file():
        console.print(f"[red]Not found: {tasks_json}[/red]")
        return 1
    if both_levels:
        console.print(
            "[yellow]Note: --both-levels is no longer needed; PP+PR split is automatic when "
            "pp_{year}.json and pr_{year}.json sit beside --tasks-json. Use --single-level "
            "to write only that JSON’s level.[/yellow]"
        )

    dual_meta: tuple[int, int | None, str] | None = None
    if not single_level:
        try:
            dual_meta = try_pp_pr_sprawozdanie_split(tasks_json)
        except (OSError, ValueError, FileNotFoundError, ValidationError) as exc:
            console.print(f"[red]{exc}[/red]")
            return 1

    if dual_meta is not None:
        year_gate, _cutoff_gate, _url_gate = dual_meta
        if year_gate not in _SPRAWOZDANIE_AUTO_PP_PR_YEARS:
            console.print(
                f"[dim]Automatic PP+PR sprawozdanie split is limited to "
                f"{', '.join(str(y) for y in sorted(_SPRAWOZDANIE_AUTO_PP_PR_YEARS))} for now "
                f"(got year {year_gate}); using single-level for this JSON.[/dim]"
            )
            dual_meta = None

    if dual_meta is not None:
        year, cutoff, url = dual_meta
        matura_root = out_dir if out_dir is not None else DATA_DIR / "assets" / "matura"
        resolved_pp = matura_root / "pp" / str(year) / "sprawozdanie"
        resolved_pr = matura_root / "pr" / str(year) / "sprawozdanie"
        fb = f", task_count fallback = {cutoff}" if cutoff is not None else ""
        console.print(
            "[cyan]PP + PR[/cyan] from one sprawozdanie (section headings in PDF; "
            f"Na poziomie… / Analiza wyników matury… / Analiza jakościowa zadań…{fb})."
        )
        source = SprawozdanieSource(year=year, level="PP", sprawozdanie_url=url)
        extract_sprawozdanie_solution_images(
            source,
            resolved_pp,
            pdf_path=pdf,
            force=force,
            dpi=dpi,
            level_split_cutoff=cutoff,
            out_dir_pr=resolved_pr,
        )
        console.print(f"Output directories: {resolved_pp} and {resolved_pr}")
        return 0

    source = SprawozdanieSource.from_json_path(tasks_json)
    level_lc = source.level.lower()
    resolved_out = (
        out_dir
        if out_dir is not None
        else DATA_DIR / "assets" / "matura" / level_lc / str(source.year) / "sprawozdanie"
    )
    extract_sprawozdanie_solution_images(
        source,
        resolved_out,
        pdf_path=pdf,
        force=force,
        dpi=dpi,
    )
    console.print(f"Output directory: {resolved_out}")
    return 0


def _handle_stats() -> int:
    json_paths = sorted(PROCESSED_MATURA_DIR.glob("*.json"))
    if not json_paths:
        console.print("[yellow]No processed JSON files found in data/processed/matura/[/yellow]")
        return 1

    task_sets = [_load_task_set(path) for path in json_paths]
    tasks = [task for task_set in task_sets for task in task_set.tasks]
    ratings = [task.difficulty_rating for task in tasks]

    summary = Table(title="Task Stats")
    summary.add_column("Metric")
    summary.add_column("Value")
    summary.add_row("Task sets", str(len(task_sets)))
    summary.add_row("Tasks", str(len(tasks)))
    summary.add_row("Mean rating", f"{mean(ratings):.1f}")
    summary.add_row("Min rating", str(min(ratings)))
    summary.add_row("Max rating", str(max(ratings)))
    console.print(summary)

    coverage = Table(title="Tag Coverage")
    coverage.add_column("Sub-tag")
    coverage.add_column("Count")
    counts = {sub_tag: 0 for sub_tag in SubTag}
    for task in tasks:
        counts[task.sub_tag] += 1
    for sub_tag, count in sorted(counts.items(), key=lambda item: item[0].value):
        coverage.add_row(sub_tag.value, str(count))
    console.print(coverage)
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(list(argv) if argv is not None else None)

    if args.command == "check-downloads":
        return _print_missing_downloads(args.year, args.level)
    if args.command == "download":
        return _handle_download(args.year, args.level, args.force)
    if args.command == "download-status":
        return _print_download_status(args.year, args.level)
    if args.command == "extract":
        return _handle_extract(args.year, args.level)
    if args.command == "run":
        return _handle_run(args.year, args.level, args.all)
    if args.command == "validate":
        return _handle_validate(args.year, args.level)
    if args.command == "extract-arkusz-images":
        return _handle_extract_arkusz_images(
            args.tasks_json,
            args.out_dir,
            args.pdf,
            args.force,
            args.include_embedded_rasters,
            args.render_task_pages,
            not args.no_merge_informacja_stems,
            not args.no_merge_tasks2_des_stems,
            args.dpi,
            args.full_page_render,
            args.task_page_crop,
            args.render_task_figures,
            args.task_page_top_trim_px,
            args.task_page_bottom_trim_px,
        )
    if args.command == "merge-informacja-stems":
        results = merge_informacja_into_task_stems(args.dir, c=console)
        console.print(f"Updated {len(results)} task PNG(s).")
        return 0
    if args.command == "merge-tasks2-des-stems":
        results2 = merge_tasks2_des_into_task_stems(args.dir, c=console)
        console.print(f"Updated {len(results2)} subtask stem PNG(s).")
        return 0
    if args.command == "extract-sprawozdanie-solutions":
        return _handle_extract_sprawozdanie_solutions(
            args.tasks_json,
            args.out_dir,
            args.pdf,
            args.force,
            args.dpi,
            args.single_level,
            args.both_levels,
        )
    if args.command == "stats":
        return _handle_stats()
    parser.error(f"unknown command: {args.command}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
