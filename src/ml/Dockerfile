FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY fraudguard_ml ./fraudguard_ml
COPY artifacts ./artifacts
ENV FRAUDGUARD_MODEL=/app/artifacts/model.joblib
USER nobody
EXPOSE 8000
CMD ["uvicorn", "fraudguard_ml.service:app", "--host", "0.0.0.0", "--port", "8000"]
