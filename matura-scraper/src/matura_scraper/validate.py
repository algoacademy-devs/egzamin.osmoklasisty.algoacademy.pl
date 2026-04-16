from __future__ import annotations

from collections import Counter

from matura_scraper.schemas import TaskSet


def _number_sort_key(number: str) -> tuple[int, ...]:
    parts = number.split(".")
    return tuple(int(part) for part in parts)


def validate_task_set(
    task_set: TaskSet,
    *,
    expected_task_count: int | None = None,
    expected_total_points: int | None = None,
) -> list[str]:
    warnings: list[str] = []

    if task_set.task_count != len(task_set.tasks):
        warnings.append(
            f"task_count={task_set.task_count} but JSON contains {len(task_set.tasks)} tasks"
        )

    task_ids = [task.id for task in task_set.tasks]
    duplicate_ids = [task_id for task_id, count in Counter(task_ids).items() if count > 1]
    if duplicate_ids:
        warnings.append(f"duplicate task ids: {', '.join(sorted(duplicate_ids))}")

    task_numbers = [task.number for task in task_set.tasks]
    duplicate_numbers = [number for number, count in Counter(task_numbers).items() if count > 1]
    if duplicate_numbers:
        warnings.append(f"duplicate task numbers: {', '.join(sorted(duplicate_numbers))}")

    sorted_numbers = sorted(task_numbers, key=_number_sort_key)
    if task_numbers != sorted_numbers:
        warnings.append("tasks are not sorted by task number")

    if expected_task_count is not None and len(task_set.tasks) != expected_task_count:
        warnings.append(f"expected {expected_task_count} tasks but extracted {len(task_set.tasks)}")

    points_sum = sum(task.max_points for task in task_set.tasks)
    if points_sum != task_set.total_points:
        warnings.append(
            f"task point sum is {points_sum}, but TaskSet.total_points is {task_set.total_points}"
        )
    if expected_total_points is not None and points_sum != expected_total_points:
        warnings.append(f"expected {expected_total_points} total points but computed {points_sum}")

    for task in task_set.tasks:
        if not 0.0 <= task.cke_percent <= 100.0:
            warnings.append(f"task {task.number} has invalid cke_percent={task.cke_percent}")
        if not 800 <= task.difficulty_rating <= 2400:
            warnings.append(
                f"task {task.number} has suspicious difficulty_rating={task.difficulty_rating}"
            )

    return warnings
