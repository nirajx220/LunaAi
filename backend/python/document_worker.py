import json
import pathlib
import re
import sys


def extract_pdf(path):
    try:
        from pypdf import PdfReader
        reader = PdfReader(path)
        return "\n\n".join((page.extract_text() or "") for page in reader.pages), len(reader.pages), "pypdf"
    except Exception as error:
        data = pathlib.Path(path).read_bytes()
        fragments = re.findall(rb"[\x20-\x7e]{5,}", data)
        text = "\n".join(fragment.decode("latin-1", errors="ignore") for fragment in fragments)
        return text, None, f"fallback:{type(error).__name__}"


def main():
    payload = json.loads(sys.stdin.read() or "{}")
    file_path = pathlib.Path(payload["path"])
    if file_path.suffix.lower() == ".pdf":
        text, pages, extractor = extract_pdf(file_path)
    else:
        text = file_path.read_text(encoding="utf-8", errors="replace")
        pages, extractor = None, "text"
    json.dump({"text": text[:2000000], "pages": pages, "extractor": extractor}, sys.stdout)


if __name__ == "__main__":
    main()
