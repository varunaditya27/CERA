"""Validate the pinned raw snapshots and build the Studio-only feature caches."""
import os
import tempfile
from pathlib import Path
from urllib.request import urlopen

from app.molecules import datasets, features


def main():
    datasets.RAW.mkdir(parents=True, exist_ok=True)
    for key, source in datasets.SOURCES.items():
        path = datasets.RAW / source.file
        if path.exists():
            raw = path.read_bytes()
        else:
            with urlopen(datasets.BASE+source.file, timeout=60) as response:
                raw = response.read(4_000_001)
        labels, invalid, duplicates = datasets.validate(raw, source)
        if not path.exists():
            with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
                tmp = Path(f.name)
                f.write(raw)
            try:
                try:
                    os.link(tmp,path)
                except FileExistsError:
                    datasets.validate(path.read_bytes(),source)
            finally:
                tmp.unlink(missing_ok=True)
        cache = features.prepare(key, list(labels))
        print(f"{key}: {source.rows} raw, {len(labels)} retained, invalid rows {invalid}, duplicate rows {duplicates}, cache SHA-256 {cache}")


if __name__ == "__main__":
    main()
