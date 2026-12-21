FROM node:24-alpine
WORKDIR /opt/watar
COPY server.cjs ./
COPY site/ ./site/
COPY licenses/ ./licenses/
EXPOSE 8099 8091

CMD ["node","server.cjs"]

