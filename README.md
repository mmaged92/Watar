# Watar | وتر

Arabic oud practice studio packaged for Home Assistant OS on amd64. Includes a metronome, Arabic rhythm exercises, microtonal tuner, practice log, score editor and local PDF following. Audio, video and scores are processed in your browser. No Home Assistant API permissions, shared directories or database are required.

## Install after publication

1. Confirm the package ghcr.io/mmaged92/watar-amd64 is public and the tag matches homeassistant/config.yaml.
2. In Home Assistant, open Settings → Apps → Install app → Repositories. Add https://github.com/mmaged92/Watar and refresh.
3. Install Watar, start it and enable the sidebar entry. Keep standalone disabled for ingress-only use.
4. Check that وتر opens inside the sidebar. Check a metronome session, refresh and test the microphone on an HTTPS origin with permission.

See [operations and Cloudflare](homeassistant/DOCS.md). For local installation from a prepared ZIP, follow the local instructions there.

## Maintainer checks

Run `node --test test/server.cjs` with Node 24. Build with `docker build -t watar-test homeassistant`. Only the homeassistant directory is used as Docker build context. The publish workflow tests the server and container before publishing the version and latest tags on main or manual dispatch. Change owner and repository references before publication if using another account. Bump config.yaml version on updates.

The site folder contains the built static application. Third-party licenses are distributed in homeassistant/licenses. No user accounts, practice records, recordings or imported scores are bundled.
