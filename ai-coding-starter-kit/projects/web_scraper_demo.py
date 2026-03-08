from __future__ import annotations

import argparse
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen


OUTPUT_FILE = Path(__file__).with_name("scrape_result.json")


class SimplePageParser(HTMLParser):
    def __init__(self, base_url: str | None = None) -> None:
        super().__init__()
        self.base_url = base_url
        self.in_title = False
        self.title_parts: list[str] = []
        self.links: list[str] = []

    @property
    def title(self) -> str:
        return "".join(self.title_parts).strip()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "title":
            self.in_title = True

        if tag == "a":
            attributes = dict(attrs)
            href = attributes.get("href")
            if not href:
                return

            if self.base_url:
                href = urljoin(self.base_url, href)

            if href not in self.links:
                self.links.append(href)

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_parts.append(data)


def load_from_url(url: str) -> str:
    request = Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; AIStarterKit/1.0; +https://example.com)"
        },
    )
    with urlopen(request, timeout=10) as response:
        charset = response.headers.get_content_charset() or "utf-8"
        return response.read().decode(charset, errors="ignore")


def load_from_file(file_path: Path) -> str:
    return file_path.read_text(encoding="utf-8")


def build_result(source: str, html: str, limit: int, base_url: str | None = None) -> dict:
    parser = SimplePageParser(base_url=base_url)
    parser.feed(html)

    return {
        "source": source,
        "title": parser.title or "(未识别到标题)",
        "link_count": len(parser.links),
        "links": parser.links[:limit],
    }


def main() -> None:
    arg_parser = argparse.ArgumentParser(description="基础网页标题与链接抓取示例")
    arg_parser.add_argument("--url", help="要抓取的网页地址")
    arg_parser.add_argument("--file", help="本地 HTML 文件路径")
    arg_parser.add_argument("--limit", type=int, default=5, help="最多保存多少个链接")
    args = arg_parser.parse_args()

    if not args.url and not args.file:
        args.url = "https://example.com"

    if args.file:
        file_path = Path(args.file).expanduser().resolve()
        html = load_from_file(file_path)
        result = build_result(str(file_path), html, args.limit)
    else:
        html = load_from_url(args.url)
        result = build_result(args.url, html, args.limit, base_url=args.url)

    OUTPUT_FILE.write_text(
        json.dumps(result, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print("抓取完成。")
    print(f"页面标题：{result['title']}")
    print(f"链接数量：{result['link_count']}")
    print(f"结果文件：{OUTPUT_FILE}")


if __name__ == "__main__":
    main()
