<p align="center">
  <img src="packages/unraid-plugin/src/usr/local/emhttp/plugins/unraidclaw/unraidclaw.png" width="96" alt="UnraidClaw logo" />
</p>

<h1 align="center">UnraidClaw</h1>

<p align="center">
  AI Agent Gateway for Unraid. Permission-enforcing REST API and MCP server that allows AI agents to manage your server.
</p>

<p align="center">
  <a href="https://github.com/emaspa/unraidclaw/releases"><img src="https://img.shields.io/github/v/release/emaspa/unraidclaw" alt="Release" /></a>
  <a href="https://www.npmjs.com/package/unraidclaw"><img src="https://img.shields.io/npm/v/unraidclaw" alt="npm" /></a>
  <img src="https://img.shields.io/badge/unraid-7.0%2B-orange" alt="Unraid 7.0+" />
  <img src="https://img.shields.io/badge/node-22%2B-green" alt="Node 22+" />
</p>

---

UnraidClaw sits between AI agents and your Unraid servers. It provides a REST API, an optional MCP endpoint (off by default) and an `unraidclaw` command-line client, all using the same tools and the same fine-grained permissions. It combines Unraid's GraphQL API with direct system integration (CLI commands for parity checks, reboot/shutdown, and syslog; filesystem operations for share config editing and notification management; network introspection via `ip`) to expose capabilities that no single Unraid API covers. Protected API calls require authentication and the relevant permission. Activity logging excludes the public health probe and successful MCP handshakes.

## Features

- **60 tools** across 14 categories: Health, Docker, Community Applications, Container Settings, Plugins, VMs, Array, Disks, Shares, System, Notifications, Network, Users, Logs
- **32 permission keys** in a resource:action matrix, configurable from the WebGUI
- **HTTPS** with auto-generated self-signed TLS certificate
- **SHA-256 API key** authentication
- **Activity logging** with JSONL format, filter, and search
- **OpenClaw plugin** available on ClawHub and npm (`openclaw plugins install clawhub:unraidclaw --accept-capabilities`)
- **Optional MCP** at `/mcp` for Streamable HTTP clients, off by default, using the same API key and permissions as the REST API
- **Command-line client** built into the plugin and available for other machines from npm (`npm install -g unraidclaw-cli`) or as a release archive. See [CLI](#cli)
- **Single-file server**, no `node_modules` needed on Unraid

## Requirements

- **Unraid 7.0.0+** (Node.js 22 is built-in)

## Installation

### From Community Applications

Search for **UnraidClaw** in the Unraid CA store and click Install.

### Manual install

```bash
# Download and install the plugin
plugin install https://raw.githubusercontent.com/emaspa/unraidclaw/main/packages/unraid-plugin/unraidclaw.plg
```

### Setup

1. Go to **Settings > Management Access** in the Unraid WebGUI, scroll to the API section, and copy your Unraid API key (must have **ADMIN** role)
2. Go to **Settings > UnraidClaw**, paste the Unraid API key into the **Unraid API Key** field
3. Generate an UnraidClaw API key (it's hashed with SHA-256; save it, it won't be shown again)
4. Configure permissions on the **Permissions** tab
5. Set Service to **Enabled** and click Apply

The server starts on port `9876` over HTTPS by default. A self-signed TLS certificate is generated on first start; see [TLS certificate](#tls-certificate) for what it contains and how clients trust it.

### Settings tab

**Settings > UnraidClaw > Settings** holds the service configuration. **Apply** writes `/boot/config/plugins/unraidclaw/unraidclaw.cfg` and restarts the service, or stops it when the service is disabled.

| Row | What it does |
|-----|--------------|
| Enable Service | Starts the gateway (`SERVICE="enable"`) |
| Enable MCP | Serves MCP at `/mcp` on the same port (`MCP_ENABLED="yes"`). Off by default. See [MCP](#mcp) |
| Listen Port | Port for the REST API and MCP, `9876` by default |
| Listen Host | Bind address, `0.0.0.0` by default. An explicit address is also added to the MCP Origin allowlist |
| Unraid WebUI Port | Port of the Unraid WebGUI, used to build the GraphQL URL |
| Unraid API Key | The Unraid API key with the ADMIN role. Leave blank to keep the stored key |
| Max Log Size (bytes) | Activity log rotation threshold, `10485760` bytes (10 MiB) by default |

The **API Key Management** section generates the UnraidClaw API key. The **TLS Certificate** section shows the current certificate's subject, subject alternative names, expiry date and SHA-256 fingerprint, warns when the certificate has no `subjectAltName`, and has a **Regenerate certificate** button. [TLS certificate](#tls-certificate) says what regenerating does and what clients must do afterwards.

## CLI

The `unraidclaw-cli` package provides the `unraidclaw` command, which manages the gateway from a terminal. It uses the same tool definitions and gateway permissions as OpenClaw and MCP, and runs on Unraid and on Linux, macOS and Windows machines with Node.js 22 or newer.

### Install

**On Unraid** there is nothing to install. The plugin puts `unraidclaw` on the `PATH` at `/usr/local/bin/unraidclaw`.

**From npm** on another machine:

```sh
npm install -g unraidclaw-cli
unraidclaw --version
```

Update it with `npm update -g unraidclaw-cli`.

**From the release archive**, for machines without npm: download `unraidclaw-cli-<version>.tar.gz` and its `.sha256` file from the [latest release](https://github.com/emaspa/unraidclaw/releases/latest).

```sh
sha256sum -c unraidclaw-cli-<version>.tar.gz.sha256   # macOS: shasum -a 256 -c
tar -xzf unraidclaw-cli-<version>.tar.gz
sudo ln -s "$PWD/unraidclaw-cli-<version>/unraidclaw" /usr/local/bin/unraidclaw
```

On Windows, add the extracted folder to `PATH` and run `unraidclaw.cmd`. The [CLI guide](packages/cli/README.md#install) also covers building from source.

### Use

```sh
unraidclaw config set-key
unraidclaw docker list
unraidclaw array status --output json
```

On Unraid, it discovers the local gateway and certificate. On another machine, set the gateway URL and trust its certificate first, comparing the fingerprint with the WebGUI before accepting:

```sh
unraidclaw config set url "https://<server>:9876"
unraidclaw trust
unraidclaw config set-key
```

Mutating commands require confirmation or `--yes`, except supported dry runs with `dryRun` set to true. See the [CLI guide](packages/cli/README.md) for credentials, certificate trust, all commands and exit codes.

## API

REST API routes return a consistent envelope (MCP uses JSON-RPC):

```json
{
  "ok": true,
  "data": { ... }
}
```

REST authentication uses the `x-api-key: <api-key>` header. `/api/health` is public and has no permission requirement. Unknown paths return 404 without checking the key, and CORS preflight requests return 204.

Routes that read through Unraid's GraphQL API need the Unraid API key from [Setup](#setup). Without it they fail with HTTP 503 and `UNRAID_API_KEY_MISSING` before contacting Unraid, and when Unraid refuses the key, for example because it was deleted, they fail with HTTP 502 and `UNRAID_API_KEY_REJECTED`, quoting Unraid's own message. Other GraphQL failures keep the code `GRAPHQL_ERROR`. `/api/health` reports `unraidApiKeyConfigured` and checks the key with an authenticated query. When the key is missing or Unraid refuses it, `status` is `degraded` and `message` says what to fix:

```json
{
  "ok": true,
  "data": {
    "status": "degraded",
    "version": "0.1.39",
    "uptime": 42,
    "graphqlReachable": false,
    "unraidApiKeyConfigured": false,
    "message": "The Unraid API key is not configured, so UnraidClaw cannot call Unraid's GraphQL API. Copy an Unraid API key with the ADMIN role from Settings > Management Access and paste it into Unraid API Key in Settings > UnraidClaw."
  }
}
```

### Endpoints

| Category | Method | Endpoint | Permission |
|----------|--------|----------|------------|
| **Health** | GET | `/api/health` | none |
| **Docker** | GET | `/api/docker/containers` | `docker:read` |
| | GET | `/api/docker/containers/:id` | `docker:read` |
| | GET | `/api/docker/containers/:id/logs` | `docker:read` |
| | POST | `/api/docker/containers` | `docker:create` |
| | POST | `/api/docker/containers/:id/:action` | `docker:update` |
| | DELETE | `/api/docker/containers/:id` | `docker:delete` |
| | GET | `/api/docker/images` | `docker:read` |
| | POST | `/api/docker/images/prune` | `docker:delete` |
| | GET | `/api/docker/updates` | `docker:read` |
| **Community Apps** | GET | `/api/ca/search?q=` | `ca:read` |
| | GET | `/api/ca/app/:name` | `ca:read` |
| | POST | `/api/ca/app/:name/install` | `ca:create` |
| | POST | `/api/ca/app/:name/update` | `ca:update` |
| | POST | `/api/ca/app/:name/remove` | `ca:delete` |
| **Container Settings** | GET | `/api/template/:name` | `template:read` |
| | POST | `/api/template/:name/edit` | `template:update` |
| **Plugins** | GET | `/api/plugins` | `plugins:read` |
| | GET | `/api/plugins/:file` | `plugins:read` |
| | POST | `/api/plugins/install` | `plugins:create` |
| | POST | `/api/plugins/:file/check` | `plugins:update` |
| | POST | `/api/plugins/:file/update` | `plugins:update` |
| | POST | `/api/plugins/:file/remove` | `plugins:delete` |
| **VMs** | GET | `/api/vms` | `vms:read` |
| | GET | `/api/vms/:id` | `vms:read` |
| | POST | `/api/vms/:id/:action` | `vms:update` |
| | DELETE | `/api/vms/:id` | `vms:delete` |
| **Array** | GET | `/api/array/status` | `array:read` |
| | GET | `/api/array/parity/status` | `array:read` |
| | POST | `/api/array/start` | `array:update` |
| | POST | `/api/array/stop` | `array:update` |
| | POST | `/api/array/parity/start` | `array:update` |
| | POST | `/api/array/parity/pause` | `array:update` |
| | POST | `/api/array/parity/resume` | `array:update` |
| | POST | `/api/array/parity/cancel` | `array:update` |
| **Disks** | GET | `/api/disks` | `disk:read` |
| | GET | `/api/disks/:id` | `disk:read` |
| **Shares** | GET | `/api/shares` | `share:read` |
| | GET | `/api/shares/:name` | `share:read` |
| | PATCH | `/api/shares/:name` | `share:update` |
| **System** | GET | `/api/system/info` | `info:read` |
| | GET | `/api/system/metrics` | `info:read` |
| | GET | `/api/system/services` | `services:read` |
| | POST | `/api/system/reboot` | `os:update` |
| | POST | `/api/system/shutdown` | `os:update` |
| **Notifications** | GET | `/api/notifications` | `notification:read` |
| | GET | `/api/notifications/overview` | `notification:read` |
| | POST | `/api/notifications` | `notification:create` |
| | POST | `/api/notifications/:id/archive` | `notification:update` |
| | DELETE | `/api/notifications/:id` | `notification:delete` |
| **Network** | GET | `/api/network` | `network:read` |
| **Users** | GET | `/api/users/me` | `me:read` |
| **Logs** | GET | `/api/logs/syslog` | `logs:read` |

### Docker create

`POST /api/docker/containers` accepts:

```json
{
  "image": "vikunja/vikunja:latest",
  "name": "vikunja",
  "ports": ["3456:3456"],
  "volumes": ["/mnt/cache/appdata/vikunja:/app/vikunja/files"],
  "env": ["VIKUNJA_SERVICE_TIMEZONE=Europe/London"],
  "restart": "unless-stopped",
  "network": "bridge",
  "icon": "https://example.com/icon.png",
  "webui": "http://[IP]:[PORT:3456]/",
  "extraArgs": "--gpus all --memory=8g",
  "postArgs": "--config /config/app.yml",
  "staticIp": "192.168.1.50",
  "privileged": false,
  "cpuset": "0-3",
  "devices": ["/dev/dri"]
}
```

Only `image` is required. The container is started immediately and an Unraid dockerMan XML template is created so it appears in the Docker tab.

The last six fields are the advanced settings of Unraid's own container form, and each is saved to the same template field, so the Docker tab shows them and rebuilds the container the same way:

- `extraArgs` is Unraid's Extra Parameters: docker run options, space separated, such as `--gpus all`, `--cap-add=SYS_ADMIN`, `--memory=8g`, `--shm-size=1g` or `--hostname=media`. It must start with an option. Networks belong in `network`, not here.
- `postArgs` is Unraid's Post Arguments: the command appended after the image, space separated.
- `staticIp` is Unraid's Fixed IP address, IPv4 or IPv6, passed as `--ip` or `--ip6`. Docker only accepts it on a user-defined network such as a macvlan, ipvlan or custom bridge, so the gateway rejects it with `bridge`, `host` and `none`.
- `privileged` must be a real boolean and defaults to false.
- `cpuset` pins the container to CPUs, as `--cpuset-cpus` reads it, for example `0-3,8`.
- `devices` passes host devices through, as `--device` reads them: `/dev/dri`, or `/dev/ttyUSB0:/dev/ttyUSB0:rwm`.

Unraid passes Extra Parameters and Post Arguments to the shell unescaped whenever a container is rebuilt from its template, so both accept only letters, digits, `: . , / + = _ -` and single spaces between tokens. Quotes, other whitespace and shell metacharacters are rejected with `400` before docker runs. Every value reaches docker through an argument list, never a shell. A container created with any of these settings in effect is refused by `POST /api/ca/app/:name/update`, which rebuilds only settings it can reproduce exactly. Update it from the Docker tab instead.

### Community Applications

The CA endpoints search the public catalog, inspect templates, and install apps. Update and removal use the installed container's saved template, not current catalog defaults.

`GET /api/ca/search?q=plex` matches every query word against names, images, maintainers and descriptions. Add `includePlugins=true` or `includeDeprecated=true` to include entries hidden by default.

`GET /api/ca/app/:name` returns template details, configurable ports, volumes and environment variables, required fields without defaults, and installation blockers. If several templates share a name, the API returns 409 with the candidates. Use `?repo=linuxserver` to select a repository.

#### Installing an app

`POST /api/ca/app/Jellyfin/install` accepts template overrides and an optional container name:

```json
{
  "repo": "linuxserver",
  "name": "jellyfin",
  "overrides": {
    "/config": "/mnt/user/appdata/jellyfin",
    "/data/tvshows": "/mnt/user/media/tv",
    "/data/movies": "/mnt/user/media/movies",
    "PUID": "99"
  },
  "dryRun": true
}
```

Override keys are the field's display name or container-side target. Unknown keys and missing required values return 400. Review the dry-run template and command preview, then set `dryRun` to `false` to install. The app appears on Unraid's Docker tab with its template, icon and WebUI link. The command preview omits some values Unraid adds, including host settings and template labels.

Installation returns 422 for unsupported templates: Extra Parameters, Post Arguments, privileged mode, device passthrough, custom networks, Additional Networks, Tailscale, pinned MAC addresses, legacy configuration, unknown field types, or an incompatible Unraid version. Deprecated, blacklisted and `.plg` entries are also refused. Use the WebGUI for these cases.

Unraid 7.4 templates can set a memory limit and a list of Additional Networks. On 7.4 the limit is written into the saved template and shown in the command preview, so the container is created with it and later updates keep it. Unraid 7.0 through 7.3 do not read the new `<Memory>` template field, so a template that sets it returns 422 there instead of installing an app whose limit would never apply. The same happens when the server's version cannot be read. An unreadable limit, a nonzero limit below Docker's 6 MB minimum, or a limit above UnraidClaw's exact numeric range returns 422 before anything is written or run. Additional Networks are refused rather than dropped, because Unraid attaches them with a second `docker network connect` step that UnraidClaw does not run.

Host paths are used as written. Supply overrides if you relocated appdata; UnraidClaw does not apply CA's path-rewriting rules. A missing `/mnt` pool or share root returns 400 rather than creating a directory on Unraid's RAM filesystem.

An existing container or `my-<name>.xml` template returns 409 and is not overwritten. A failed install keeps its template so you can inspect it and finish from the Docker tab.

#### Updating and removing an installed app

These endpoints take the **installed container name** from the Docker tab, which may differ from the catalog name:

- `POST /api/ca/app/:name/update`
- `POST /api/ca/app/:name/remove`

Both accept `{"dryRun": true}`. A preview reads the installed configuration but does not pull images or change containers. The container must have a matching saved template and Unraid's `net.unraid.docker.managed=dockerman` label. Concurrent actions against the same container return 409.

Update pulls the current image tag and preserves saved ports, paths, variables and network mode, plus the container's restart policy, pids limit and attached Docker volumes. Running apps return to running; stopped apps remain stopped. If the image has not changed, no replacement is created.

The replacement is created before stopping the old container. UnraidClaw swaps their names, starts the replacement when needed, verifies its state, then removes the old container without deleting its image or volumes. A failed replacement triggers a rollback. If rollback fails, the error identifies the original container for recovery. Container rollback cannot reverse changes an updated app makes to its data.

Updates refuse paused or unstable containers and configurations they cannot reproduce, including unsupported template fields, device access, custom runtime settings and resource limits. Install plans, update previews and their errors redact values marked `Mask="true"` and the values of variables and labels with a secret-looking name, such as `TUNNEL_TOKEN`, `DB_PASSWORD` or `API_KEY`, which templates often leave unmasked.

Remove deletes only the container. Appdata, Docker volumes, the image and the saved template remain. Use **Add Container** on the Docker tab to recreate it from the saved configuration.

### Container settings

`GET /api/template/:name` returns an installed container's saved template: its settings (image, network, fixed IP, privileged mode, Extra Parameters, Post Arguments, CPU pinning, memory limit, Tailscale) and every port, path, variable, label and device. Values marked `Mask="true"` come back as `***`, and so do variables and labels with a secret-looking name, such as `TUNNEL_TOKEN` or `DB_PASSWORD`, the same rule install plans and update previews use.

`POST /api/template/:name/edit` changes the template and rebuilds the container from it, the way editing it on the Docker tab and clicking **Apply** does. The name is the installed container name from the Docker tab.

```json
{
  "settings": { "Network": "br0", "MyIP": "192.168.1.60", "ExtraParams": "--device=/dev/dri" },
  "config": [
    { "type": "Variable", "target": "PUID", "value": "1000" },
    { "type": "Path", "target": "/media", "value": "/mnt/user/media", "mode": "ro" }
  ],
  "removeConfig": [{ "type": "Port", "target": "1900", "mode": "udp" }],
  "dryRun": true
}
```

`settings` sets template elements as text. `config` adds or changes entries, matched by type and target, plus protocol for a port and device path for a device (`replaces` names the device being changed). `removeConfig` deletes entries. Only what the request names changes. Renaming is not supported.

The command is built by Unraid's own docker manager (`xmlToCommand`, through `scripts/docker-command`), so every setting the Docker tab supports on the server is supported, with the same result. Unlike app updates, edits do not refuse privileged mode, devices, Extra Parameters or custom networks. A network that does not exist is refused, because Unraid would otherwise switch the container to `none`. Unraid hands Extra Parameters and Post Arguments to the shell unescaped, so an edit that sets either accepts only letters, digits, `: . , / + = _ -` and single spaces, as `POST /api/docker/containers` does; a value already in the template is left as it is.

`template:update` is off by default and is in no preset other than full admin. Privileged mode and host devices give a container the host, so grant it as you would root access.

A dry run returns the changes, the command with masked values redacted, the networks the container is connected to afterward, and the host paths that would be created. Nothing is pulled, created or written.

A real edit pulls the image only when it is not on the server yet, so changing settings never updates an app. It creates missing host paths as `nobody:users` and backs up the template to `/boot/config/plugins/unraidclaw/template-backups/`. It then builds the replacement under a temporary name before touching the running container. The swap and rollback work as they do for app updates. A running app must still be running a few seconds after starting. If it is not, the original returns and the new container's last log lines are included in the error. The template is saved only after the rebuilt container passes those checks. Docker volumes the container has that the new command does not mount are carried over. Bind mounts the edit drops are reported. A restarting container can be edited; paused or dying ones are refused.

`"pull": true` pulls the newest image for the template's tag first and rebuilds on it, with the same swap and rollback. With no other change it is an update for any container, including the privileged ones `POST /api/ca/app/:name/update` refuses, and it does nothing when the image is already the newest. The template is left exactly as it is, with no backup or rewrite, when the edit changes no setting. A dry run pulls nothing.

### Plugins

The separate Plugins endpoints manage Unraid `.plg` plugins without CA. List and inspect require `plugins:read`; install requires `plugins:create`; check and update require `plugins:update`; removal requires `plugins:delete`. All four permissions default to off.

Install takes an explicit public HTTPS URL ending in `.plg`. Downloads have size and time limits; private addresses, unsafe URLs and redirects to them are refused. The plugin manager runs the downloaded installer as root, so use sources you trust.

Check and update are separate operations. `POST /api/plugins/:file/check` downloads the published definition and stages it in `/tmp/plugins`. `POST /api/plugins/:file/update` applies that staged version. A check changes the staged files even though it does not install anything. Older, mismatched and unregistered one-shot definitions are refused as updates.

`POST /api/plugins/:file/remove` runs the plugin's own uninstall scripts. Those scripts may delete configuration or data; unlike CA container removal, data preservation is not guaranteed.

Every mutating Plugins endpoint accepts `{"dryRun": true}` to return a plan without downloading, writing or executing scripts. Plugin names accept the `.plg` suffix or omit it. OS plugins are protected. UnraidClaw can list, inspect and check itself, but self-install, self-update and self-removal require the Unraid WebGUI or Unraid's `plugin` command because they stop the API server. The `unraidclaw` CLI uses this API and has the same restriction.

### Docker actions

`POST /api/docker/containers/:id/:action` where action is one of: `start`, `stop`, `restart`, `pause`, `unpause`

### Docker images

`GET /api/docker/images` lists every image with the containers, running or stopped, that were created from it:

```json
{
  "images": [
    {
      "id": "sha256:4f1c...",
      "repoTags": ["lscr.io/linuxserver/plex:latest"],
      "sizeBytes": 352187392,
      "created": "2026-10-01T04:12:09Z",
      "dangling": false,
      "inUseBy": ["plex"],
      "unused": false
    }
  ],
  "totals": { "count": 41, "sizeBytes": 18234511360, "danglingCount": 9, "danglingSizeBytes": 2147483648, "unusedCount": 14, "unusedSizeBytes": 4294967296 }
}
```

`dangling` means the image has no tag; `unused` means no container references it.

`POST /api/docker/images/prune` removes images no container references. It needs `docker:delete`. The body is optional:

```json
{ "dryRun": true, "mode": "dangling", "olderThanHours": 72 }
```

`mode` is `dangling` (the default, untagged images only) or `unused` (any image no container uses, tagged or not). `olderThanHours` keeps images created more recently. Unknown fields, a `dryRun` that is not a boolean and an `olderThanHours` that is not a whole number from 0 to 87600 are refused before docker runs. An image that a container uses, including a stopped one, is never selected. A dry run returns exactly the images that would go:

```json
{
  "dryRun": true,
  "mode": "dangling",
  "olderThanHours": 72,
  "images": [{ "id": "sha256:9b2e...", "repoTags": [], "sizeBytes": 104857600, "created": "2026-09-02T10:00:00Z" }],
  "reclaimableBytes": 104857600,
  "removed": [],
  "failed": [],
  "reclaimedBytes": 0,
  "verified": false
}
```

A real run removes each selected image with `docker rmi -- <id>`, without force, so docker also refuses one that is in use; an image under several tags is removed by the tags it was listed with, since docker refuses to remove such an image by ID. `docker image prune` is never used, so what is removed is exactly the list. A fresh listing then checks the images are gone. `removed`, `failed` (with docker's error) and `reclaimedBytes` report the outcome, and `verified` is true when every image docker removed without error is no longer listed; otherwise the response is a 500 `VERIFICATION_FAILED` that still carries the result. `reclaimedBytes` sums image sizes, so layers shared with other images can make the space actually freed smaller. A run selects at most 500 images. Use `mode: "unused"` with care: an app reinstalled later has to pull its image again.

### Container updates

`GET /api/docker/updates` reports which containers have an image update available. It reads Unraid's own update cache, `/var/lib/docker/unraid-update-status.json`, which the Docker tab's Check for Updates and the scheduled update check (`/usr/local/emhttp/plugins/dynamix.docker.manager/scripts/dockerupdate check`) write. It never contacts a registry or pulls an image, so the answer is only as fresh as the cache:

```json
{
  "cache": { "path": "/var/lib/docker/unraid-update-status.json", "exists": true, "modifiedAt": "2026-10-17T06:00:00.000Z", "ageSeconds": 21600, "entries": 38 },
  "containers": [
    {
      "name": "plex",
      "id": "0b8d...",
      "image": "lscr.io/linuxserver/plex",
      "cacheKey": "lscr.io/linuxserver/plex:latest",
      "state": "running",
      "updateAvailable": true,
      "localDigest": "sha256:1111...",
      "remoteDigest": "sha256:2222...",
      "cacheStatus": "false"
    }
  ],
  "totals": { "containers": 24, "updatesAvailable": 3, "upToDate": 19, "unknown": 2 }
}
```

Each container is looked up under the key Unraid uses, its image with `library/` added to an official image and `:latest` to an untagged one. `updateAvailable` is `true` when the cached local and remote digests differ, `false` when they match, and `"unknown"` when the entry is missing, has no remote digest or has status `undef` (for example a registry Unraid could not reach). A missing, unreadable or malformed cache file is reported in `cache.error` and makes every container `"unknown"`. To refresh the cache, use Check for Updates on the Docker tab; that script also refreshes templates and may send update notifications, so UnraidClaw does not run it. To apply an update, use `POST /api/ca/app/:name/update` or a container edit with `"pull": true`.

### VMs

`GET /api/vms` and `GET /api/vms/:id` read the VM list from Unraid's GraphQL API, which needs Unraid's VM service (libvirt). That service runs only while VMs are enabled in Settings > VM Manager and the array is started. When it is not running, both routes fail with HTTP 503 and `VMS_UNAVAILABLE` instead of `GRAPHQL_ERROR`, so a stopped VM service is not mistaken for a server without VMs. A server with the service running and no VMs gets an empty list.

### VM actions

`POST /api/vms/:id/:action` where action is one of: `start`, `stop`, `force-stop`, `pause`, `resume`, `reboot`, `reset`

### Share details

`GET /api/shares` and `GET /api/shares/:name` return each share's settings and free space. This is a share that writes to a pool first and is moved to two array disks:

```json
{
  "name": "media",
  "comment": "",
  "allocator": "highwater",
  "floor": "0",
  "splitLevel": "",
  "include": ["disk1", "disk2"],
  "exclude": [],
  "free": 1024000000,
  "size": 0,
  "cache": true,
  "useCache": "yes",
  "cachePool": "cache",
  "cachePool2": null,
  "freeHuman": "953.7 GiB",
  "sizeHuman": "0 KiB"
}
```

- `useCache` is Unraid's own setting: `no` (array only), `only` (pool only), `yes` (new files go to the pool and the mover moves them to the array) or `prefer` (new files go to the pool and the mover moves them from the array to the pool).
- `cachePool` is the pool. Unraid can keep a name there that it ignores when `useCache` is `no`. `cachePool2`, when set, is a second pool used in place of the array.
- `cache` is true when `useCache` is anything but `no`. These four fields come from Unraid's live share state, and `null` in `cache` and `useCache` means it could not be read, not that the share has no pool.
- `include` and `exclude` list array disks. An empty `include` means all of them.
- `free` and `size` are in KB (1000 bytes), as Unraid's API returns them.

### Share update

`PATCH /api/shares/:name` accepts:

```json
{
  "comment": "My share description",
  "allocator": "highwater",
  "splitLevel": "1",
  "floor": "0"
}
```

## MCP

MCP is off by default. In **Settings > UnraidClaw > Settings**, set **Enable MCP** to **Yes** and click **Apply**. This writes `MCP_ENABLED="yes"` to `/boot/config/plugins/unraidclaw/unraidclaw.cfg` and restarts the service. The endpoint is `https://<server>:9876/mcp`, on the same port as the REST API. While MCP is off, `/mcp` returns HTTP 404 for every method, with or without a key.

Authenticate with the UnraidClaw API key using `x-api-key: <key>` or `Authorization: Bearer <key>`; `x-api-key` takes precedence if both are sent. Query parameters cannot supply the key. Failed attempts count toward the same per-IP limit as the REST API.

### Connecting a client

The certificate is self-signed, so copy it to the machine running the client first. Clients that verify it need a copy that matches the server; see [TLS certificate](#tls-certificate) for when it changes.

```bash
mkdir -p ~/.config/unraidclaw
scp "root@<server>:/boot/config/plugins/unraidclaw/tls/cert.pem" ~/.config/unraidclaw/cert.pem
```

**Claude Code** ([MCP docs](https://code.claude.com/docs/en/mcp)) is a Node application, so `NODE_EXTRA_CA_CERTS` makes it trust the certificate. Set it in the shell that starts `claude`, for example in your shell profile:

```bash
export NODE_EXTRA_CA_CERTS=~/.config/unraidclaw/cert.pem
claude mcp add --transport http unraidclaw "https://<server>:9876/mcp" --header "x-api-key: <key>"
```

Add `--scope user` to make the server available in every project. Run `/mcp` inside Claude Code to check the connection.

**Codex** can add a Streamable HTTP server with `codex mcp add --url`, but its MCP client cannot be told to trust a self-signed certificate, so that connection fails. Connect through [mcp-remote](https://www.npmjs.com/package/mcp-remote) instead, which runs locally as a stdio server and forwards to the gateway using Node:

```bash
codex mcp add unraidclaw \
  --env NODE_EXTRA_CA_CERTS=$HOME/.config/unraidclaw/cert.pem \
  -- npx -y mcp-remote@latest "https://<server>:9876/mcp" \
     --transport http-only --header "x-api-key:<key>"
```

This writes the key into `~/.codex/config.toml` in plain text. mcp-remote looks for OAuth metadata before connecting; the gateway answers those requests with 404, and it then connects with the key.

**Other clients** that accept an HTTP MCP server entry:

```json
{
  "mcpServers": {
    "unraidclaw": {
      "type": "http",
      "url": "https://<server>:9876/mcp",
      "headers": {
        "x-api-key": "<key>"
      }
    }
  }
}
```

A client that cannot trust the certificate can use the same mcp-remote command as its stdio server.

### Protocol

Supported protocol versions are `2025-11-25`, `2025-06-18` and `2025-03-26`. Initialization echoes a supported version or returns the latest for an unknown version. Send `Content-Type: application/json`, `Accept: application/json, text/event-stream` and the negotiated `MCP-Protocol-Version` header. An absent version header defaults to `2025-03-26`; an unsupported value returns HTTP 400 with JSON-RPC error `-32600` listing the supported versions.

The transport uses stateless JSON responses without SSE or sessions. It supports `initialize`, `ping`, `tools/list` and `tools/call`; notifications receive HTTP 202 with an empty body. Batches are rejected with `-32600` for every version, including `2025-03-26`.

| Method | Endpoint | Availability and permissions |
|--------|----------|------------------------------|
| POST | `/mcp` | Enabled only with MCP; API key required; each tool uses its existing REST permission |
| GET, DELETE | `/mcp` | HTTP 405 when enabled, after Origin and API key checks |
| OPTIONS | `/mcp` | HTTP 204 when enabled and Origin is allowed; no key required |
| Any | `/mcp` | HTTP 404 when disabled |

The endpoint exposes the same 60 tools as the OpenClaw plugin, without OpenClaw's `server` argument. Read-only tools carry `readOnlyHint`; every other tool carries `destructiveHint`. Each call runs through the gateway's own `/api/` route in process, so the permission matrix, body validation, dry-run rules and blockers apply unchanged. OpenClaw keeps using `/api/*` whether MCP is on or off.

### Activity log

A tool call writes one entry for `/mcp` with the tool name in `tool`, and takes `resource`, `action` and `statusCode` from the `/api/` route the tool ran, so a call refused by the permission matrix shows 403 even though the MCP response itself is HTTP 200. The route also gets its own entry, with its full path, except for `/api/health`. A tool call rejected before it reached a route, for example over invalid arguments, keeps resource `mcp` and action `tools/call`. Successful `initialize`, notifications, `ping` and `tools/list` requests are omitted from the activity log. Their failures are logged with the method as the action; notification methods use action `notification`. GET and DELETE responses with status 405 are also omitted. A request refused before its method was read, such as one with a missing key or malformed JSON, uses action `rejected`. The Activity Log tab and the Recent Activity card on the Dashboard show the tool name, or for other `/mcp` entries the action, after the path.

### Origin

If present, `Origin` must exactly match the gateway's configured scheme and port with a loopback address, a local interface IP or the explicit **Listen Host**; other origins receive HTTP 403. The allowlist is built at startup without trusting incoming Host or forwarded headers, so a browser frontend or reverse proxy using a different public origin is rejected. Requests without an `Origin` header, which non-browser clients normally send, are accepted.

## TLS certificate

The service generates a self-signed certificate on first start and stores it as `cert.pem` and `key.pem` in `/boot/config/plugins/unraidclaw/tls`. The key is EC prime256v1 and the certificate is valid for ten years. Its `subjectAltName` names the server's host name, `<host>.local`, `localhost`, `127.0.0.1`, `::1` and the host's stable global IPv4 and IPv6 addresses. Temporary and deprecated IPv6 privacy addresses are left out because they rotate on their own.

A certificate created by an earlier version has no `subjectAltName`. It is replaced once, on the first service start after the upgrade, and the old pair is kept as `cert.pem.bak` and `key.pem.bak` in the same directory. A certificate that already has a `subjectAltName` is never replaced automatically, including when the server's addresses change. If OpenSSL is missing or generation fails, the service starts with the existing files. On a fresh install with an OpenSSL that cannot add extensions it falls back to a certificate without `subjectAltName`, and without OpenSSL at all it serves plain HTTP.

To replace a certificate whose names or addresses are out of date, open **Settings > UnraidClaw > Settings** and use the **TLS Certificate** section. It shows the certificate's subject, subject alternative names, expiry date and SHA-256 fingerprint, and warns when `subjectAltName` is missing. **Regenerate certificate** asks for confirmation, then moves the current pair to `cert.pem.bak` and `key.pem.bak` (an existing backup moves to the first free numbered suffix, such as `cert.pem.bak.1`), restarts the service so it generates a new pair, and refreshes the displayed details. If the files cannot be moved, restoration is attempted and the service is not restarted. A failed restoration reports that manual recovery is needed. If the restart fails or produces no usable certificate, the previous pair stays available as `.bak` files. Only one regeneration runs at a time. The WebGUI reads the certificate's public details with OpenSSL and never opens the private key.

The CLI displays the same SHA-256 fingerprint during `unraidclaw trust`. Compare it with the WebGUI before accepting the certificate.

What this means for clients:

- A client that trusts the certificate can verify the server's host name or IP address against the `subjectAltName`. Node-based clients such as Claude Code can trust it with [`NODE_EXTRA_CA_CERTS`](https://nodejs.org/api/cli.html#node_extra_ca_certsfile) pointing to a local copy of `cert.pem`. After the one-time replacement or a regeneration, the client must replace its copy and restart, because the new certificate has a different key and fingerprint.
- The OpenClaw plugin accepts the self-signed certificate with `tlsSkipVerify: true`. That disables verification entirely, so it is unaffected by regeneration but also does not check which server it is talking to.
- A certificate created before this change has no alternative names until it is replaced, so strict clients cannot verify it even when they trust it. The Settings tab shows a warning in that case.

## OpenClaw plugin

The [OpenClaw](https://github.com/openclaw/openclaw) plugin exposes all 60 tools to any AI agent that supports the OpenClaw protocol.

### Install

```bash
openclaw plugins install clawhub:unraidclaw --accept-capabilities
```

The same package is on npm. OpenClaw asks you to confirm installs from outside ClawHub, so installing from npm needs `--force`:

```bash
openclaw plugins install unraidclaw --force --accept-capabilities
```

### Update

```bash
openclaw plugins update unraidclaw --accept-capabilities
```

Then restart the gateway with `openclaw gateway restart` so it loads the new version.

### Configure

Edit `~/.openclaw/openclaw.json`:

**Single server:**

```json
{
  "plugins": {
    "allow": ["unraidclaw"],
    "entries": {
      "unraidclaw": {
        "config": {
          "serverUrl": "https://YOUR_UNRAID_IP:9876",
          "apiKey": "YOUR_API_KEY",
          "tlsSkipVerify": true
        }
      }
    }
  }
}
```

**Multiple servers:**

```json
{
  "plugins": {
    "allow": ["unraidclaw"],
    "entries": {
      "unraidclaw": {
        "config": {
          "servers": [
            {
              "name": "home",
              "serverUrl": "https://<home-server>:9876",
              "apiKey": "<api-key>",
              "tlsSkipVerify": true,
              "default": true
            },
            {
              "name": "work",
              "serverUrl": "https://<work-server>:9876",
              "apiKey": "<api-key>"
            }
          ]
        }
      }
    }
  }
}
```

With multi-server, every tool accepts an optional `server` parameter (e.g. `unraid_docker_list(server: "work")`). If omitted, the first server marked `default` is used, or the first configured server if none is marked.

Set `tlsSkipVerify: true` to accept the gateway's self-signed certificate. The plugin does not verify the certificate in that mode; see [TLS certificate](#tls-certificate).

**Keeping the API key out of the config file:** you don't have to hard-code the key in `openclaw.json`. OpenClaw expands `${VAR}` references from the environment at config-load time, so you can point `apiKey` at an environment variable:

```json
"apiKey": "${UNRAID_API_KEY}"
```

The secret then lives in your environment (shell, systemd `EnvironmentFile`, or container secret) and never in `openclaw.json`. This works for `servers[].apiKey` in the multi-server form too.

**Provider-backed secrets (`SecretRef`):** `apiKey` also accepts an OpenClaw `SecretRef` object, so the key can come from one of your configured secret providers (env, file, exec, or the shared store). OpenClaw resolves it before the plugin loads, so the plugin only ever sees the resolved string:

```json
"apiKey": { "source": "file", "provider": "default", "id": "/unraidclaw_key" }
```

`source` is any source your OpenClaw version supports (`env`, `file`, `exec`, and `store` on OpenClaw 2026.9 or later; `store` needs version 0.1.17 or later of the OpenClaw plugin); `provider` names a provider from your `secrets.providers` config; `id` is the lookup key. This also works per-server on `servers[].apiKey`.

### Tools

| Category | Tools |
|----------|-------|
| Health | `unraid_health_check` |
| Docker | `unraid_docker_list`, `unraid_docker_inspect`, `unraid_docker_logs`, `unraid_docker_create`, `unraid_docker_start`, `unraid_docker_stop`, `unraid_docker_restart`, `unraid_docker_pause`, `unraid_docker_unpause`, `unraid_docker_remove`, `unraid_docker_images`, `unraid_docker_prune_images`, `unraid_docker_update_status` |
| Community Apps | `unraid_ca_search`, `unraid_ca_app`, `unraid_ca_install`, `unraid_ca_update`, `unraid_ca_remove` |
| Container Settings | `unraid_template_get`, `unraid_template_edit` |
| Plugins | `unraid_plugins_list`, `unraid_plugin_info`, `unraid_plugin_install`, `unraid_plugin_check_updates`, `unraid_plugin_update`, `unraid_plugin_remove` |
| VMs | `unraid_vm_list`, `unraid_vm_inspect`, `unraid_vm_start`, `unraid_vm_stop`, `unraid_vm_pause`, `unraid_vm_resume`, `unraid_vm_force_stop`, `unraid_vm_reboot` |
| Array | `unraid_array_status`, `unraid_array_start`, `unraid_array_stop`, `unraid_parity_status`, `unraid_parity_start`, `unraid_parity_pause`, `unraid_parity_resume`, `unraid_parity_cancel` |
| Disks | `unraid_disk_list`, `unraid_disk_details` |
| Shares | `unraid_share_list`, `unraid_share_details`, `unraid_share_update` |
| System | `unraid_system_info`, `unraid_system_metrics`, `unraid_service_list`, `unraid_system_reboot`, `unraid_system_shutdown` |
| Notifications | `unraid_notification_list`, `unraid_notification_create`, `unraid_notification_archive`, `unraid_notification_delete` |
| Network | `unraid_network_info` |
| Users | `unraid_user_me` |
| Logs | `unraid_syslog` |

## Permissions

Permissions use a `resource:action` format. Configure them from the WebGUI Permissions tab or edit `/boot/config/plugins/unraidclaw/permissions.json` directly.

| Category | Permissions |
|----------|------------|
| Docker | `docker:read` (also image lists and update status), `docker:create`, `docker:update`, `docker:delete` (also image pruning) |
| Community Apps | `ca:read`, `ca:create`, `ca:update`, `ca:delete` |
| Container Settings | `template:read`, `template:update` |
| Plugins | `plugins:read`, `plugins:create`, `plugins:update`, `plugins:delete` |
| VMs | `vms:read`, `vms:update`, `vms:delete` |
| Array & Storage | `array:read`, `array:update`, `disk:read`, `share:read`, `share:update` |
| System | `info:read`, `os:update`, `services:read` |
| Notifications | `notification:read`, `notification:create`, `notification:update`, `notification:delete` |
| Network | `network:read` |
| Users | `me:read` |
| Logs | `logs:read` |

The WebGUI includes **Read Only**, **Docker Manager**, **VM Manager**, **Full Admin**, and **None** presets. Docker Manager includes all four `ca:` permissions. Read Only includes `plugins:read`. Plugin write permissions must be enabled individually or through Full Admin.

## Architecture

```
                                                        GraphQL ──> Unraid API
                                                       /            (list queries, array, disks)
┌─────────────┐     HTTPS      ┌──────────────────┐──+
│  AI Agent   │ ─────────────> │   UnraidClaw     │   \
│  (OpenClaw  │   x-api-key    │   (Fastify)      │    CLI ──────> docker, virsh, mdcmd,
│  or MCP)    │                │                  │   /            reboot, ip, ...
└─────────────┘                │  - Auth          │──+
                               │  - Permissions   │   \
                               │  - Activity Log  │    Filesystem > share configs, syslog,
                               └──────────────────┘                 notifications
```

OpenClaw and the CLI call `/api/*` over HTTPS. MCP clients, when MCP is enabled, call `/mcp` on the same gateway. The tool definitions live once, in the openclaw-plugin package, which exports them as a transport-neutral registry (`unraidclaw/tools`, from `src/registry.ts`). The OpenClaw entry registers that registry with OpenClaw and sends HTTP requests to the gateway. The gateway's MCP adapter imports the same registry and runs each tool call through its own `/api/` route in process, so authentication, permission checks and activity logging are shared and no second network connection is made.

This is a pnpm monorepo with four packages:

| Package | Description |
|---------|-------------|
| `packages/shared` | Shared TypeScript types, permission definitions, API interfaces |
| `packages/unraid-plugin/server` | Fastify REST API and optional MCP endpoint, bundles to a single CJS file |
| `packages/cli` | Standalone `unraidclaw` command, bundled as CommonJS for local Unraid and remote Node.js clients |
| `packages/openclaw-plugin` | OpenClaw plugin entry plus the transport-neutral tool registry (`unraidclaw/tools`) that the gateway's MCP adapter and the CLI consume, published to npm as `unraidclaw` |

## Security

- The gateway stores a SHA-256 hash of its API key. A CLI user can save the plaintext client key in a private config file, or on Unraid flash where POSIX file modes are unavailable. See the [CLI security notes](packages/cli/README.md#use-on-the-unraid-server)
- REST requests require `x-api-key`, except the public `/api/health` probe. MCP POST, GET and DELETE requests accept `x-api-key` or `Authorization: Bearer` and require a key. CORS preflight requests do not require a key. When MCP is off, `/mcp` does not exist
- MCP rejects any `Origin` outside an allowlist built at startup from loopback, the local interface addresses and the configured Listen Host, which blocks DNS rebinding from a browser. Requests without an `Origin` header are allowed, so for non-browser clients the API key is the only protection
- Failed authentication is limited per IP to 10 attempts per minute; REST and MCP share the counter. Requests to paths that do not exist return 404 without checking the key and do not count, so MCP clients probing for OAuth metadata do not lock themselves out
- Protected API routes, including calls dispatched by MCP tools, check their required permission before execution. Health has no permission requirement
- Activity logging records requests with timestamps, endpoints, and results, excluding `/api/health` and the MCP connection traffic described above. An MCP tool call is logged as the `/mcp` request, with the tool name and the route's outcome, plus a separate entry for the `/api/` route it ran in process, except health. Successful MCP handshakes and GET/DELETE responses with status 405 are not logged; other failed connection requests are
- HTTPS uses a self-signed EC (prime256v1) certificate valid for ten years, with the server's names and stable addresses in `subjectAltName`. This lets a client that trusts the certificate verify the host name. It does not protect a client that skips verification, and a client that has not trusted it sees a warning or refuses to connect. See [TLS certificate](#tls-certificate)
- The server runs locally on your Unraid box, no cloud dependencies

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the build, test and pull-request workflow. AI agents working on this tree should read [AGENTS.md](AGENTS.md) first.

## License

MIT
