FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements_local.txt .
RUN python -m pip install --no-cache-dir 'pip==26.3.1' -r requirements_local.txt && python -m pip check && python -m pip uninstall -y pip && useradd --system --create-home one
COPY --chown=one:one *.py ./
COPY --chown=one:one routes ./routes
COPY --chown=one:one services ./services
COPY --chown=one:one data ./data
RUN (getent group 1000 >/dev/null || groupadd --gid 1000 render-secrets) && usermod -aG 1000 one
# Headless API. The slim interpreter ships _tkinter without Tcl/Tk.
# Do not ship an unusable extension or exempt it from the native-link check.
RUN chmod 0444 /app/requirements_local.txt && python -c "import pathlib,sysconfig; root=pathlib.Path(sysconfig.get_config_var('DESTSHARED')); [lib.unlink() for lib in root.glob('_tkinter.*.so')]"
USER one
CMD ["python","-m","uvicorn","server:app","--host","0.0.0.0","--port","8443","--ssl-certfile","/run/one-tls/server.crt","--ssl-keyfile","/run/one-tls/server.key","--no-proxy-headers","--timeout-keep-alive","1","--timeout-graceful-shutdown","35"]
