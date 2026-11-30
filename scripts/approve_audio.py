"""Publish a manually checked interval from the original section recording."""
import argparse
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
INDEX = SITE / "audio-review" / "entries.json"
WORDS = ROOT / "words.json"


def cut(source, start_ms, end_ms, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".part.mp3")
    subprocess.run([
        "ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(source),
        "-ss", f"{start_ms / 1000:.3f}", "-t", f"{(end_ms - start_ms) / 1000:.3f}",
        "-ac", "1", "-ar", "24000", "-b:a", "64k", str(temp)
    ], check=True)
    temp.replace(path)


def save_json(path, data, indent):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=indent) + "\n", encoding="utf-8")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id", type=int)
    parser.add_argument("source", type=int, nargs="?")
    parser.add_argument("start", type=float, nargs="?", help="起點秒數")
    parser.add_argument("end", type=float, nargs="?", help="終點秒數")
    parser.add_argument("--withdraw", action="store_true", help="將此字退回待複核")
    args = parser.parse_args()
    index = json.loads(INDEX.read_bytes())
    words = json.loads(WORDS.read_bytes())
    row = next((r for r in index["rows"] if r["id"] == args.id), None)
    if not row:
        parser.error("這個 ID 不在四至六年級複核清單。")
    word = next(w for w in words if w["id"] == args.id)
    if args.withdraw:
        if any(value is not None for value in (args.source, args.start, args.end)):
            parser.error("--withdraw 只接受詞條 ID。")
        word["audio"] = None
        row.update(status="pending", evidence="人工退回，請重新聽取原音。")
        save_json(INDEX, index, 1)
        save_json(WORDS, words, 1)
        return
    if args.start is None or args.end is None:
        parser.error("請填入錄音編號與起訖秒數。")
    if args.source not in index["sources"] or args.source // 100 != row["grade"]:
        parser.error("請選擇該年級的詞條與來源錄音。")
    source = INDEX.parent / "sources" / f"{args.source}.m4a"
    length = float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(source)
    ]))
    if not 0 <= args.start < args.end <= length:
        parser.error("起訖時間超出原音範圍。")
    start, end = round(args.start * 1000), round(args.end * 1000)
    if end <= start:
        parser.error("片段長度不足一毫秒。")
    clip = f"audio/reviewed/{args.id:04}-{args.source}-{start}-{end}.mp3"
    cut(source, start, end, SITE / clip)
    word["audio"] = clip
    row.update(source=args.source, start=start/1000, end=end/1000,
               clip=clip, status="manual", evidence="依原始錄音人工確認")
    save_json(INDEX, index, 1)
    save_json(WORDS, words, 1)
    print(clip)


if __name__ == "__main__":
    main()
