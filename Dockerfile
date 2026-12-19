FROM python:3.13-slim

WORKDIR /app

COPY backend/ .

RUN pip install --no-cache-dir "fastapi[standard]>=0.115.0" "sqlmodel>=0.0.22" "mysql-connector-python>=9.0.0"

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
