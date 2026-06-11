#!/usr/bin/env python3
"""Migrate com.easybi.core.adapter -> com.easybi.metadata.adapter (UTF-8 safe). ALREADY EXECUTED — do not re-run."""
from __future__ import annotations

import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
META_SRC = ROOT / "easybi-metadata" / "src"
OLD_PREFIX = "com/easybi/core/adapter"
NEW_PREFIX = "com/easybi/metadata/adapter"

REPLACEMENTS = [
    ("package com.easybi.core.adapter.model;", "package com.easybi.metadata.adapter.model;"),
    ("package com.easybi.core.adapter.pool;", "package com.easybi.metadata.adapter.pool;"),
    ("package com.easybi.core.adapter.impl;", "package com.easybi.metadata.adapter.impl;"),
    ("package com.easybi.core.adapter;", "package com.easybi.metadata.adapter;"),
    ("import com.easybi.core.adapter.model.", "import com.easybi.metadata.adapter.model."),
    ("import com.easybi.core.adapter.pool.", "import com.easybi.metadata.adapter.pool."),
    ("import com.easybi.core.adapter.impl.", "import com.easybi.metadata.adapter.impl."),
    ("import com.easybi.core.adapter.", "import com.easybi.metadata.adapter."),
]


def migrate_metadata_tree(kind: str) -> None:
    old_root = META_SRC / kind / "java" / Path(OLD_PREFIX)
    new_root = META_SRC / kind / "java" / Path(NEW_PREFIX)
    if not old_root.exists():
        return
    for path in sorted(old_root.rglob("*.java")):
        rel = path.relative_to(old_root)
        target = new_root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        content = path.read_text(encoding="utf-8")
        for old, new in REPLACEMENTS:
            content = content.replace(old, new)
        target.write_text(content, encoding="utf-8")
    shutil.rmtree(old_root)
    core_dir = META_SRC / kind / "java" / "com" / "easybi" / "core"
    if core_dir.exists() and not any(core_dir.rglob("*")):
        shutil.rmtree(core_dir)


def update_repo_imports() -> None:
    for path in ROOT.rglob("*.java"):
        if "target" in path.parts:
            continue
        if "easybi-metadata" in path.parts and "com/easybi/metadata/adapter" in str(path).replace("\\", "/"):
            continue
        text = path.read_text(encoding="utf-8")
        updated = text
        for old, new in REPLACEMENTS:
            if "package com.easybi.core.adapter" in old:
                continue
            updated = updated.replace(old, new)
        if updated != text:
            path.write_text(updated, encoding="utf-8")


def main() -> None:
    migrate_metadata_tree("main")
    migrate_metadata_tree("test")
    update_repo_imports()
    print("adapter package migration complete")


if __name__ == "__main__":
    main()
