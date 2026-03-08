from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path


HISTORY_FILE = Path(__file__).with_name("calculator_history.txt")
EXPRESSION_PATTERN = re.compile(
    r"^\s*(-?\d+(?:\.\d+)?)\s*([+\-*/%])\s*(-?\d+(?:\.\d+)?)\s*$"
)


def format_number(value: float) -> str:
    if value.is_integer():
        return str(int(value))
    return f"{value:.10g}"


def calculate(left: float, operator: str, right: float) -> float:
    if operator == "+":
        return left + right
    if operator == "-":
        return left - right
    if operator == "*":
        return left * right
    if operator == "/":
        if right == 0:
            raise ZeroDivisionError("除数不能为 0")
        return left / right
    if operator == "%":
        if right == 0:
            raise ZeroDivisionError("取余时除数不能为 0")
        return left % right
    raise ValueError(f"不支持的运算符: {operator}")


def append_history(record: str) -> None:
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with HISTORY_FILE.open("a", encoding="utf-8") as history_file:
        history_file.write(f"[{timestamp}] {record}\n")


def show_history() -> None:
    if not HISTORY_FILE.exists():
        print("暂无历史记录。")
        return

    print("\n--- 历史记录 ---")
    print(HISTORY_FILE.read_text(encoding="utf-8").strip() or "暂无历史记录。")
    print("----------------\n")


def parse_expression(text: str) -> tuple[float, str, float] | None:
    matched = EXPRESSION_PATTERN.match(text)
    if not matched:
        return None

    left, operator, right = matched.groups()
    return float(left), operator, float(right)


def main() -> None:
    print("欢迎使用命令行计算器。")
    print("支持的写法示例：12 + 5、9 / 3、10 % 3")
    print("输入 history 查看历史记录，输入 q 退出。\n")

    while True:
        user_input = input("请输入表达式：").strip()

        if user_input.lower() in {"q", "quit", "exit"}:
            print("已退出计算器。")
            break

        if user_input.lower() == "history":
            show_history()
            continue

        parsed = parse_expression(user_input)
        if parsed is None:
            print("输入格式不正确，请使用类似 12 + 5 的格式。\n")
            continue

        left, operator, right = parsed
        try:
            result = calculate(left, operator, right)
        except ZeroDivisionError as error:
            print(f"计算失败：{error}\n")
            continue

        output = (
            f"{format_number(left)} {operator} {format_number(right)} = {format_number(result)}"
        )
        print(output + "\n")
        append_history(output)


if __name__ == "__main__":
    main()
