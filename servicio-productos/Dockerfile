FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# Usuario sin privilegios; solo puede escribir en /app/data (volumen de SQLite)
RUN useradd --system --no-create-home --uid 10001 app \
    && mkdir -p /app/data && chown app:app /app/data
USER app
EXPOSE 3002
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:3002/', timeout=4)"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3002"]
