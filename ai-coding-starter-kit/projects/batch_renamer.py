from __future__ import annotations

import argparse
import csv
from pathlib import Path


LOG_FILE_NAME = "rename_log.csv"


def collect_files(folder: Path) -> list[Path]:
    files = []
    for item in sorted(folder.iterdir()):
        if item.is_file() and item.name != LOG_FILE_NAME:
            files.append(item)
    return files


def build_new_name(prefix: str, number: int, width: int, suffix: str) -> str:
    return f"{prefix}_{number:0{width}d}{suffix.lower()}"


def preview_changes(files: list[Path], prefix: str, start: int) -> list[tuple[Path, str]]:
    width = max(2, len(str(start + len(files) - 1)))
    changes: list[tuple[Path, str]] = []

    for index, file_path in enumerate(files, start=start):
        new_name = build_new_name(prefix, index, width, file_path.suffix)
        changes.append((file_path, new_name))

    return changes


def write_log(folder: Path, changes: list[tuple[str, str]]) -> None:
    log_path = folder / LOG_FILE_NAME
    with log_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["old_name", "new_name"])
        writer.writerows(changes)


def rename_files(folder: Path, changes: list[tuple[Path, str]]) -> None:
    performed_changes: list[tuple[str, str]] = []
    for old_path, new_name in changes:
        new_path = folder / new_name
        if new_path.exists() and new_path != old_path:
            raise SystemExit(f"目标文件已存在，已停止执行：{new_path.name}")
        old_path.rename(new_path)
        performed_changes.append((old_path.name, new_name))

    write_log(folder, performed_changes)


def main() -> None:
    parser = argparse.ArgumentParser(description="批量重命名示例工具")
    parser.add_argument("--folder", required=True, help="目标文件夹路径")
    parser.add_argument("--prefix", required=True, help="重命名前缀")
    parser.add_argument("--start", type=int, default=1, help="起始编号")
    parser.add_argument("--dry-run", action="store_true", help="仅预览，不执行")
    args = parser.parse_args()

    folder = Path(args.folder).expanduser().resolve()
    if not folder.exists() or not folder.is_dir():
        raise SystemExit(f"目标文件夹不存在：{folder}")

    files = collect_files(folder)
    if not files:
        raise SystemExit("目标文件夹中没有可重命名的文件。")

    changes = preview_changes(files, args.prefix, args.start)
    print("以下是计划变更：")
    for old_path, new_name in changes:
        print(f"- {old_path.name} -> {new_name}")

    if args.dry_run:
        print("\n当前为预览模式，未执行真正改名。")
        return

    rename_files(folder, changes)
    print(f"\n已完成重命名，日志文件已保存到：{folder / LOG_FILE_NAME}")


if __name__ == "__main__":
    main()
