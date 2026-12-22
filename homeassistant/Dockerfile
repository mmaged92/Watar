FROM node:24-bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
ENV TESSDATA_PREFIX=/opt/tessdata
ARG AUDIVERIS_VERSION=5.11.0
ARG AUDIVERIS_SHA256=ae714594f40e54b1a4951fc3f914f08ae38fe5d07b7f2283b1a904fdb6e0a318
# Audiveris (AGPL-3.0) reads printed sheet music. Pinned release, checked by hash.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl fontconfig fonts-dejavu-core \
 && curl -fsSL -o /tmp/audiveris.deb "https://github.com/Audiveris/audiveris/releases/download/${AUDIVERIS_VERSION}/Audiveris-${AUDIVERIS_VERSION}-ubuntu22.04-x86_64.deb" \
 && echo "${AUDIVERIS_SHA256}  /tmp/audiveris.deb" | sha256sum -c - \
 && mkdir -p /etc/xdg/menus /usr/share/applications /usr/share/desktop-directories \
 && { apt-get install -y --no-install-recommends /tmp/audiveris.deb \
      || { printf '#!/bin/sh\nexit 0\n' > /var/lib/dpkg/info/audiveris.postinst && dpkg --configure -a; }; } \
 && rm /tmp/audiveris.deb \
 && mkdir -p /opt/tessdata \
 && curl -fsSL -o /opt/tessdata/eng.traineddata https://github.com/tesseract-ocr/tessdata/raw/4.1.0/eng.traineddata \
 && echo "daa0c97d651c19fba3b25e81317cd697e9908c8208090c94c3905381c23fc047  /opt/tessdata/eng.traineddata" | sha256sum -c - \
 && apt-get purge -y curl && apt-get autoremove -y \
 && rm -rf /var/lib/apt/lists/* \
 && launcher="$(find /opt -path '*/bin/Audiveris' -type f | head -1)" \
 && test -n "$launcher" && ln -s "$launcher" /usr/local/bin/audiveris
WORKDIR /opt/watar
COPY server.cjs ./
COPY site/ ./site/
COPY licenses/ ./licenses/
EXPOSE 8099 8091

CMD ["node","server.cjs"]
