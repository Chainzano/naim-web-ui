![Chainzano — NAIM Web UI](docs/brand/cover.png)

[Wiki](https://github.com/Chainzano/naim-web-ui/wiki) · [NAIM Core](https://github.com/Chainzano/naim-core) · [NAIM CLI](https://github.com/Chainzano/naim-cli) · [Chainzano](https://chainzano.com/products/naim) · [LGPL v3](LICENSE)

# NAIM Web UI

Use NAIM Web UI to inspect compute nodes, manage models and control access to deployments. The interface connects to the NAIM controller through Caddy, which forwards `/api` and `/mcp` requests.

For local development, [build and test](#build-and-test) with simulated responses. For a running NAIM installation, [connect to a controller](#run-with-a-controller).

## Build and test

Use Node.js 22.

```bash
npm ci
npm test
npm run build
npx playwright install --with-deps
npm run test:e2e
```

The browser tests use simulated controller responses. To start the development server, run `npm run dev`. The build uses `/` as its default base path. To change it, set `NAIM_WEB_UI_BASE_PATH` before you run the build.

## Run with a controller

Build the image locally and run it with Docker Compose.

```bash
docker build --tag naim-web-ui:local .
docker compose up --detach
```

Open `http://localhost:18081`. The default controller address is `http://host.docker.internal:18080`. Set `NAIM_CONTROLLER_UPSTREAM` to use a different address. See `docker-compose.yml` for the other settings.

## Controller contract

`contracts/naim-contracts.json` contains the routes, plane schema, templates, and training catalogue from the `naim-core` commit in `library.lock.json`. To update the contract, copy the file from the new commit and update the pin in the same change.

The tests in `src/contract` check that the contract contains each controller route the Web UI calls. The build writes the route list to `dist/naim-routes.json`. The container serves it at `/naim-routes.json`.

## License

See the [dependency and font notices](public/THIRD_PARTY_NOTICES.md).

NAIM is licensed under the GNU Lesser General Public License, version 3. See [LICENSE](LICENSE) and [COPYING](COPYING). Third-party components keep their own licenses.
