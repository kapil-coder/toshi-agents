#!/bin/bash
# Toshi Drawing Desk tools setup v1.0 (17-12-2026). One time, ~2-5 min. Safe to run again.
# Makes a private Python environment at ~/.toshi-drawing (outside iCloud and the app folder) with:
#   ezdxf (DXF for AutoCAD), pymupdf (PDF), openpyxl (Excel BOM), cadquery (STEP 3D for SolidWorks, optional).
set -u
VENV="$HOME/.toshi-drawing"
PY=""
for p in /opt/homebrew/bin/python3.12 /opt/homebrew/bin/python3.11 /usr/local/bin/python3.12 /usr/local/bin/python3.11 python3.12 python3.11 python3; do
  if command -v "$p" >/dev/null 2>&1; then PY="$p"; break; fi
done
[ -z "$PY" ] && { echo "NO-PYTHON: install Python 3.11+ first (brew install python@3.12)"; exit 1; }
echo "Python: $($PY --version) ($PY)"
[ -x "$VENV/bin/python" ] || "$PY" -m venv "$VENV" || { echo "VENV-FAILED"; exit 1; }
"$VENV/bin/python" -m pip install -q --upgrade pip >/dev/null 2>&1
"$VENV/bin/python" -m pip install -q "ezdxf>=1.3,<2" "pymupdf>=1.24" "openpyxl>=3.1" || { echo "BASE-INSTALL-FAILED"; exit 1; }
if "$VENV/bin/python" -m pip install -q "cadquery>=2.4"; then STEP=ok; else STEP="not installed (DXF/PDF/Excel still work; STEP skipped)"; fi
"$VENV/bin/python" - <<'PYEOF'
import ezdxf, pymupdf, openpyxl
print('ezdxf', ezdxf.__version__, '| pymupdf', pymupdf.VersionBind, '| openpyxl', openpyxl.__version__)
try:
    import cadquery; print('cadquery', cadquery.__version__)
except Exception as e:
    print('cadquery: not available')
PYEOF
echo "STEP: $STEP"
echo "SETUP-OK: run drawings with $VENV/bin/python scripts/drawing/sliding_gate.py ..."
