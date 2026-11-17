# Contexto de build = raiz do projeto (pastas backend/ e frontend/ = seu projeto Vite completo)
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /srv/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=web /web/dist /srv/frontend/dist
ENV STATIC_DIR=/srv/frontend/dist DATABASE_PATH=/data/vemsus.db TRUST_PROXY=true
RUN useradd -m app && mkdir /data && chown app /data
USER app
VOLUME /data
EXPOSE 8000
# --no-access-log: a URL das buscas pode conter a localização do usuário (LGPD / brief: "sem coleta de dados pessoais")
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--proxy-headers", "--forwarded-allow-ips=*"]
