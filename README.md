# naim-web-ui

`naim-web-ui` is the Web UI of NAIM. Caddy sends its files, and sends `/api` and `/mcp` to the NAIM controller. `docker-compose.yml` runs the Web UI next to a controller and describes its variables.

## Work on this computer

Use Node.js 22.

```bash
npm ci
npm test            # unit tests and route contract
npm run build       # build, budgets of the files, dist/naim-routes.json
npm run test:e2e    # browser tests
```

`NAIM_WEB_UI_BASE_PATH` sets the base path of a build. The default is `/`.

## The contract with the controller

- `contracts/naim-contracts.json` is a copy of the contracts of the library `naim-node`: routes, plane schema, templates and training catalogue. Do not edit it.
- The tests in `src/contract` check that the copy has each route that the Web UI calls.
- The build writes the routes of the Web UI to `dist/naim-routes.json`. The image has this file as `/srv/naim-routes.json`. The release of the controller reads it from the Web UI on main.

## The pin of the library

`library.lock.json` has the commit of `naim-node` and the digest of its package image `naim/libnaim-dev`. The package has the contracts and the scripts that the NAIM repositories share. This repository has no copy of these scripts.

```bash
scripts/fetch-library.sh buildhost        # get the pinned package in the folder library/
scripts/update-library.sh <commit>   # move the pin and the contracts to a release
```

The two commands need SSH access to buildhost. Move the pin with a pull request after a release of the library. Only a package from a release on `main` is accepted.

Without the package, the script tests can use the files of a `naim-node` folder:

```bash
mkdir -p library/share/naim
ln -s <naim-node>/scripts library/scripts
ln -s <naim-node>/contracts/naim-contracts.json library/share/naim/
bash scripts/ci/web-ui-gate.sh scripts
```

## Gate

The workflow `NAIM Web UI gate` runs for each pull request, for a push to `main` and for each release. `scripts/ci/web-ui-gate.sh` has its stages:

1. `scripts`: the contracts are those of the pin, the workflow files, and the script tests
2. `images`: the image with the real Caddy, and `docker-compose.yml`
3. `browser`: unit tests, route contract, build with budgets, browser tests

After an error in the browser tests, the run has their results as the artifact `web-ui-test-results-<attempt>` for 7 days. A merge that has the tree of a checked pull request does not run the stages again.

## Release

Start the workflow `NAIM Web UI release`. The order for a new route is: library, `naim-cli`, Web UI.

| Mode | Result |
| --- | --- |
| `build-only` | Gate and images. No change of main |
| `build-and-deploy` | The same, then the image runs on main. Only from the branch `main` |
| `rollback` | The image before the last deployment runs on main. Only from the branch `main` |

A deployment takes the lock on main, which the releases of all NAIM repositories use. It checks that the controller on main has each route of the Web UI. If the Web UI does not become healthy, the old image starts again.

Each deployment saves the shared scripts on main in `releases/library-scripts/<commit of the library>/`. The file `current-naim-web-ui` there has the commit of the last deployment. A rollback and the unlock use this copy, so they work without the registry and without buildhost. In this case the tags of a rollback do not move, and the run shows a warning.

| Tag of `naim/web-ui` | Image |
| --- | --- |
| `<sha>` | Base path `/naim/`, AMD64 and ARM64 |
| `<sha>-root` | Base path `/`, for an installation on one computer |
| `latest`, `latest-root` | The images of the last deployment |
| `rollback-web-ui`, `rollback-web-ui-root` | The images before it |

The registry keeps the two newest releases and the images that run. The package image of the library has the tag `retained-naim-web-ui`, so the registry keeps the pin of `main`. The gate moves this tag, but only for the head of `main`.
