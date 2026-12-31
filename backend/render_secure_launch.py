"""Opt-in Render entry point. Default Compose Docker CMD is unchanged."""
import os
import stat
import tempfile
from pathlib import Path

SOURCE = Path("/etc/secrets/pcs-one-one-config-consumer.key.secret")

def copy_key(source, directory):
    # The mount must not be writable by group or readable by other users.
    fd = os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as src:
        info = os.fstat(src.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_mode & 0o037:
            raise ValueError("Invalid signing key mount permissions")
        data = src.read(65537)
        if not data or len(data) > 65536:
            raise ValueError("Invalid signing key mount size")
    target = Path(directory) / "consumer.key"
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "wb") as out:
        out.write(data)
    return str(target)

def main():
    if os.geteuid() == 0:
        raise SystemExit("Non-root launch required")
    if os.environ.get("ONE_RUNTIME_CONSUMER_KEY_FILE") != str(SOURCE):
        raise SystemExit("Render signing key path required")
    os.umask(0o077)
    directory = tempfile.mkdtemp(prefix="pcs-one-")
    try:
        os.environ["ONE_RUNTIME_CONSUMER_KEY_FILE"] = copy_key(SOURCE, directory)
        os.execvp("python", ["python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8443",
             "--ssl-certfile", "/etc/secrets/pcs-one-one-tls-server.crt.secret",
             "--ssl-keyfile", "/etc/secrets/pcs-one-one-tls-server.key.secret",
             "--no-proxy-headers", "--timeout-keep-alive", "1", "--timeout-graceful-shutdown", "35"])
    except Exception:
        # Do not emit credentials or file contents.
        raise SystemExit("Render secure launch failed") from None

if __name__ == "__main__":
    main()
