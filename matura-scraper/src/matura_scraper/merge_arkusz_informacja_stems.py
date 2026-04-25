"""Post-step: stack shared *Informacja* PNGs above each per-task stem PNG in ``arkusz-images``.

Matches ``{year}_tasks_des_{a}_{b}_…_pageNNN.png`` and, for each task id in the middle segment,
overwrites ``{year}_task<id>_pageNNN.png`` with a vertical merge (``tasks_des`` on top, previous
task image below, left-aligned, white padding to max width).

Re-running on already merged outputs stacks the *Informacja* block again; restore per-task
PNGs (re-run ``extract-arkusz-images`` for task pages) if you need to redo this step.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from PIL import Image
from rich.console import Console

# Same naming as :func:`matura_scraper.extract_arkusz_images._filename_for_informacja_page_png` —
# middle is ``"_"``.join(task ids) (e.g. ``7_8_9`` or ``12.1_12.2``).
_TASKS_DES_PNG_RE = re.compile(
    r"^(\d+)_tasks_des_(.+)_page(\d{3})\.png$",
    re.IGNORECASE,
)
# ``{year}_tasks2_des_12_page012.png`` — parent *Zadanie 12.* shared stem; children are 12, 12.1, 12.2, …
_TASKS2_DES_PNG_RE = re.compile(
    r"^(\d+)_tasks2_des_([^_]+)_page(\d{3})\.png$",
    re.IGNORECASE,
)
# ``{year}_task12.1_page012.png`` (number between ``task`` and ``_page``; no extra underscores in number)
_STEM_PAGE_PNG_RE = re.compile(
    r"^(\d+)_task(.+?)_page(\d{3})\.png$",
    re.IGNORECASE,
)

console = Console()


@dataclass(frozen=True, slots=True)
class InformacjaMergeResult:
    """One updated stem file after compositing a ``tasks_des`` image on top."""

    task_png: Path
    width: int
    height: int
    des_source: str


def _load_rgb_image(path: Path) -> Image.Image:
    im = Image.open(path)
    if im.mode in ("RGB", "L"):
        return im.convert("RGB")
    if im.mode == "RGBA":
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[3])
        return bg
    if im.mode == "P" and "transparency" in im.info:
        im_rgba = im.convert("RGBA")
        bg = Image.new("RGB", im_rgba.size, (255, 255, 255))
        bg.paste(im_rgba, mask=im_rgba.split()[3])
        return bg
    return im.convert("RGB")


def _vertical_stack_left(d_top: Image.Image, d_bot: Image.Image) -> Image.Image:
    w = max(d_top.width, d_bot.width)
    h = d_top.height + d_bot.height
    out = Image.new("RGB", (w, h), (255, 255, 255))
    out.paste(d_top, (0, 0))
    out.paste(d_bot, (0, d_top.height))
    return out


def _task_ids_from_des_middle(mid: str) -> list[str]:
    """``mid`` is the segment between ``_tasks_des_`` and ``_page`` (joined task ids with ``_``)."""
    if not mid or not mid.strip():
        return []
    return [p for p in mid.split("_") if p]


def merge_informacja_into_task_stems(
    arkusz_images_dir: Path,
    *,
    c: Console | None = None,
) -> list[InformacjaMergeResult]:
    """Find ``*tasks_des*_page*.png`` files in ``arkusz_images_dir`` and stack each over the
    matching per-task ``*_task*_*page*.png`` files (in place).

    Skips a task if the task PNG is missing; logs a warning. Returns one result per successful
    overwrite.
    """
    log = c or console
    if not arkusz_images_dir.is_dir():
        log.print(f"[yellow]merge informacja: not a directory: {arkusz_images_dir}[/yellow]")
        return []

    des_paths = sorted(arkusz_images_dir.glob("*.png"))
    out: list[InformacjaMergeResult] = []
    for des_path in des_paths:
        m = _TASKS_DES_PNG_RE.match(des_path.name)
        if m is None:
            continue
        year_s, mid, page_s = m.group(1), m.group(2), m.group(3)
        task_ids = _task_ids_from_des_middle(mid)
        if not task_ids:
            log.print(f"[yellow]merge informacja: empty task list in {des_path.name}[/yellow]")
            continue
        d_top = _load_rgb_image(des_path)
        for tid in task_ids:
            task_name = f"{year_s}_task{tid}_page{page_s}.png"
            task_path = arkusz_images_dir / task_name
            if not task_path.is_file():
                log.print(
                    f"[yellow]merge informacja: missing {task_name} for {des_path.name} — skip task {tid!r}[/yellow]"
                )
                continue
            d_bot = _load_rgb_image(task_path)
            stacked = _vertical_stack_left(d_top, d_bot)
            stacked.save(task_path, "PNG", optimize=True)
            out.append(
                InformacjaMergeResult(
                    task_png=task_path,
                    width=stacked.width,
                    height=stacked.height,
                    des_source=des_path.name,
                )
            )
            log.print(
                f"[green]merged informacja[/green] {des_path.name} + {task_name} -> {task_name} "
                f"({stacked.width}x{stacked.height})"
            )
    return out


def _is_subtask_of_parent_stem2(parent: str, task_num: str) -> bool:
    """True if *task* belongs to a multipart parent *parent* (e.g. 12, 12.1, 12.2 for parent ``12``)."""
    p = parent.strip()
    t = task_num.strip()
    if not p or not t:
        return False
    if t == p:
        return True
    return t.startswith(p + ".")


def _task_num_sort_key(num: str) -> tuple[int, ...]:
    """Natural order: ``'12'`` < ``'12.1'`` < ``'12.2'`` < ``'12.10'``."""
    if not num:
        return (0,)
    segs: list[str] = []
    for p in num.split("."):
        if p.isdigit():
            segs.append(p)
    if segs:
        return tuple(int(x) for x in segs)
    return (0,)


def merge_tasks2_des_into_task_stems(
    arkusz_images_dir: Path,
    *,
    c: Console | None = None,
) -> list[InformacjaMergeResult]:
    """For each ``*tasks2_des*`` PNG, stack it above every per-subtask ``*_task*`` stem whose
    task number is that parent (``12``) or a sub-number (``12.1``, ``12.2``), in natural order;
    overwrites each subtask file in place. Children may be on *different* pages from the
    ``tasks2_des`` filename.

    Re-running on already merged output stacks the parent block again (same caveat as
    :func:`merge_informacja_into_task_stems`).
    """
    log = c or console
    if not arkusz_images_dir.is_dir():
        log.print(f"[yellow]merge tasks2_des: not a directory: {arkusz_images_dir}[/yellow]")
        return []

    all_pngs = list(arkusz_images_dir.glob("*.png"))
    out: list[InformacjaMergeResult] = []
    for des_path in sorted(all_pngs):
        m = _TASKS2_DES_PNG_RE.match(des_path.name)
        if m is None:
            continue
        year_s, parent, _page = m.group(1), m.group(2), m.group(3)
        child_paths: list[Path] = []
        for p in all_pngs:
            if p == des_path:
                continue
            m2 = _STEM_PAGE_PNG_RE.match(p.name)
            if m2 is None:
                continue
            if m2.group(1) != year_s:
                continue
            tnum = m2.group(2)
            if not _is_subtask_of_parent_stem2(parent, tnum):
                continue
            child_paths.append(p)

        def _stem_tnum(p: Path) -> str:
            g = _STEM_PAGE_PNG_RE.match(p.name)
            return g.group(2) if g is not None else ""

        child_paths = sorted(
            set(child_paths),
            key=lambda path: _task_num_sort_key(_stem_tnum(path)),
        )
        d_top = _load_rgb_image(des_path)
        for task_path in child_paths:
            m2b = _STEM_PAGE_PNG_RE.match(task_path.name)
            if m2b is None:
                continue
            tname = m2b.group(2)
            d_bot = _load_rgb_image(task_path)
            stacked = _vertical_stack_left(d_top, d_bot)
            stacked.save(task_path, "PNG", optimize=True)
            out.append(
                InformacjaMergeResult(
                    task_png=task_path,
                    width=stacked.width,
                    height=stacked.height,
                    des_source=des_path.name,
                )
            )
            log.print(
                f"[green]merged tasks2_des[/green] {des_path.name} + {task_path.name} -> "
                f"{task_path.name} ({stacked.width}x{stacked.height}) [parent {parent} task {tname}]"
            )
    return out
