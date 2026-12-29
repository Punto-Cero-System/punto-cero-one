"""Run standalone audits as tests while preserving their checks and exit status."""
from pathlib import Path
import subprocess
import sys

import pytest

from conftest import STANDALONE_AUDITS


@pytest.mark.parametrize("script", STANDALONE_AUDITS)
def test_standalone_audit(script):
    path = Path(__file__).with_name(script)
    result = subprocess.run(
        [sys.executable, str(path)], cwd=path.parent.parent,
        capture_output=True, text=True, timeout=60,
    )
    assert result.returncode == 0, result.stdout + result.stderr
