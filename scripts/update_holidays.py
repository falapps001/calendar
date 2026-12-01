"""Refresh Japan's national holidays in holidays.json from the Cabinet Office CSV.

Runs weekly in GitHub Actions (.github/workflows/holidays.yml). Only the "jp" part is
touched; the hand-edited "id" and "isl" corrections are kept as they are.
"""
import csv, io, json, datetime, pathlib, urllib.request

URL = "https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv"
PATH = pathlib.Path(__file__).resolve().parent.parent / "holidays.json"

def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "falapps-calendar-holiday-updater"})
    raw = urllib.request.urlopen(req, timeout=30).read()
    text = raw.decode("cp932")
    first = datetime.date.today().year - 1
    dates = {}
    for row in csv.reader(io.StringIO(text)):
        if len(row) < 2 or "/" not in row[0]:
            continue
        y, m, d = (int(x) for x in row[0].split("/"))
        if y >= first:
            dates[f"{y:04d}-{m:02d}-{d:02d}"] = row[1].strip()
    if not dates:
        raise SystemExit("No holidays found in the CSV; leaving holidays.json unchanged.")
    data = json.loads(PATH.read_text(encoding="utf-8"))
    jp = data.setdefault("jp", {})
    years = sorted({int(k[:4]) for k in dates})
    if jp.get("dates") == dates and jp.get("years") == years:
        print("Japan holidays unchanged.")
        return
    jp.update({"source": URL, "years": years, "dates": dates})
    data["updated"] = datetime.date.today().isoformat()
    PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {len(dates)} Japan holidays for {years[0]}–{years[-1]}.")

if __name__ == "__main__":
    main()
