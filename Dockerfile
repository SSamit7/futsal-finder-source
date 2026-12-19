# API container for Futsal Finder. The server uses only Node.js built-ins.
FROM node:24-alpine
WORKDIR /app
COPY server ./server
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server/index.js"]
