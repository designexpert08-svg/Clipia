# Exécuteur d'agent Clipia : une instance par agent, sans secret, sans internet.
FROM node:22-alpine
RUN apk add --no-cache python3 py3-pip git bash ffmpeg \
 && mkdir -p /espace && chown node:node /espace
COPY runner.mjs /app/runner.mjs
USER node
WORKDIR /espace
ENV PORT=8790 CLIPIA_ESPACE=/espace
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8790/sante || exit 1
CMD ["node", "/app/runner.mjs"]
