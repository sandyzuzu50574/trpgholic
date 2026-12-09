"""Run with Python and openpyxl when syncing the site's management workbook."""
import json
from pathlib import Path
import sys

from openpyxl import load_workbook

root = Path(__file__).resolve().parents[1]
target = root / "app" / "hosted-count.json"
workbook = load_workbook(sys.argv[1], read_only=True, data_only=True)
sheets = [sheet for sheet in workbook if sheet.title.startswith("帶團｜")]
if len(sheets) != 4:
    raise ValueError("找不到四個帶團分頁")

total = 0
missing = []
for sheet in sheets:
    rows = iter(sheet.values)
    headers = next(rows)
    title = headers.index("劇本名稱")
    count = headers.index("帶團次數")
    for number, row in enumerate(rows, 2):
        if len(row) <= title or not row[title]:
            continue
        value = row[count] if len(row) > count else None
        if value is None:
            missing.append(f"{sheet.title} 第 {number} 列")
            continue
        if type(value) not in (int, float) or not float(value).is_integer() or value < 0:
            raise ValueError(f"{sheet.title} 第 {number} 列的帶團次數須為非負整數")
        total += int(value)

if missing:
    print(f"尚有 {len(missing)} 筆未填帶團次數，保留上次發布的總數。")
else:
    target.write_text(json.dumps({"total": total}, indent=2) + "\n", encoding="utf-8")
    print(f"主持次數合計 {total}")
