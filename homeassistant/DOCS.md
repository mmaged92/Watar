# Watar deployment

## Local installation before publication

Use the local archive containing the watar folder. Extract it to the Home Assistant local apps directory (often exposed as addons or local_apps by Samba). The path must be watar/config.yaml directly under that directory. The local config omits image so Supervisor builds the Dockerfile locally. Refresh the app store. Install the local Watar app, start it, and enable Show in sidebar. Internet is needed to pull the Node base image. Choose either the local or published distribution for normal use.

The sidebar endpoint listens inside the container on 8099 and accepts the Supervisor proxy only. Never forward that port. Service workers are disabled in the embedded page. A direct web port is optional and off by default. No Home Assistant API permission or storage mounts are needed.

## Optional Cloudflare Tunnel

Choose a dedicated hostname you control. The following names are placeholders. Do not change an existing financial app, wildcard policy or DNS record.

1. First create a Cloudflare Access self-hosted application for the exact hostname. Allow only approved identities. Check that no bypass policy applies. Use the [Cloudflare self-hosted application guide](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/).
2. Decide where the tunnel connector runs. Only enable the standalone listener if you can restrict connections to that connector. Set standalone to true, map container port 8091 to an unused host port such as 8091 in the app Network settings, and restart. This HTTP endpoint has no login of its own. Cloudflare Access does not guard direct LAN requests. Use local firewall or network isolation to restrict the origin. Do not forward ports on the router.
3. Add a new published application route on the existing tunnel for that dedicated hostname. Use HTTP service http://HOME_ASSISTANT_LAN_IP:8091 with the actual reachable internal address and chosen port. Never use the Supervisor ingress port or a temporary ingress URL. Leave all other routes intact. See [Cloudflare tunnel routing](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/).
4. Check from a clean signed-out browser on mobile data that Access challenges or denies the request before Watar loads. Sign in with an approved identity and test HTTPS, microphone, metronome and home screen installation. Check that other apps are unaffected. A previously installed offline copy can still open locally after Access expires.
5. To roll back, remove only Watar's tunnel route and its dedicated DNS record, disable standalone, clear the port mapping and restart. Remove its Access application last.

## Data and device limits

Practice history, preferences and scores are browser-local and tied to each origin. A new hostname or device starts separately. No data transfers automatically from a desktop preview. Home Assistant backups do not include browser data. Keep the old browser profile and export scores separately before changing origin. Save recordings before leaving the studio. Use a trusted device. Ingress iframe permissions may restrict microphone and camera. Use the standalone HTTPS page if necessary.

Reference: [Home Assistant app configuration](https://contributors.home-assistant.io/apps/reference/configuration/).

## Reading sheet music from PDF

On the النوتة page, "رفع نوتة من PDF أو صورة" sends a PDF, PNG or JPG (up to 20 MB) to this app, which reads it with [Audiveris](https://github.com/Audiveris/audiveris) 5.11 and loads the result into the score editor. The file is processed inside the container and deleted afterwards. Expect a minute or more per page and up to about 1–2 GB of memory while it runs. Only one file is read at a time. The standalone port allows 30 files per hour.

Recognition works best on clean, printed, single-staff scores. It takes the top line of the first part, expands repeats and first/second endings, and rounds rhythms to sixteenths. Quarter-tone accidentals (half-flat, half-sharp) are not recognised by Audiveris: check maqam notes such as E half-flat and fix them by tapping the note in the editor. Handwritten scores rarely work.

Audiveris is licensed under the GNU AGPL 3.0; see licenses/AUDIVERIS-LICENSE.txt. It is included unmodified from its official release, and its source is at https://github.com/Audiveris/audiveris.
