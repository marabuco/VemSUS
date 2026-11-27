# Contexto de build = raiz do projeto (pastas backend/ e frontend/)
FROM node:22-alpine AS web
RUN npm install -g pnpm@10.34.3
WORKDIR /web
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ ./
RUN pnpm build

FROM python:3.12-slim
WORKDIR /srv/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=web /web/dist /srv/frontend/dist
ENV STATIC_DIR=/srv/frontend/dist DATABASE_PATH=/data/vemsus.db TRUST_PROXY=true PORT=8000
RUN useradd -m app && mkdir /data && chown app /data
USER app
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD python -c "import os,urllib.request as u; u.urlopen('http://127.0.0.1:%s/api/health' % os.environ.get('PORT','8000'), timeout=4)" || exit 1
# --no-access-log: a URL das buscas pode conter a localização do usuário (LGPD / brief: "sem coleta de dados pessoais")
# Forma shell para respeitar $PORT (Render/Railway/Heroku definem a porta por variável).
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log --proxy-headers --forwarded-allow-ips='*'
