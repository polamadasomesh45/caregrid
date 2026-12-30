# Caregrid

A C11 port of the CAREGRID hospital operations demonstration. All 12 locations, 15 weighted corridors, five equipment types and 63 initial units come from the audited project. The data and the maps are fictional. Use them for evaluation only.

## Run on your Mac

Open a terminal in the extracted `caregrid` folder, alongside `package.json`. Use Node.js 22 or newer. The WebAssembly binary is included and there are no npm packages to install.

```sh
npm run dev
```

Visit [Hospital Navigation](http://127.0.0.1:3000/) or [Equipment Monitoring](http://127.0.0.1:3000/equipment.html). Use the link below either form to reach the other sign-in page.

| Local page | Username | Local password | Access |
| --- | --- | --- | --- |
| Hospital Navigation | `visitor` | `local-guest-26` | Patients, visitors and general users can find routes and view the two floors. |
| Equipment Monitoring | `management` | `local-staff-26` | Hospital management can view the dashboard, create and allocate requests, block or restore corridors and demonstrate the algorithms. |

The local server only listens on the loopback address. Press Control+C to stop it. If port 3000 is busy, run `PORT=3001 npm run dev` and use the address it prints. Open the pages through the server so the API can handle sign-in.

Each browser profile holds one role at a time. Sign out to switch roles or use two separate browser profiles to demonstrate both simultaneously. The local server saves changes in `.local-data.json`. To repeat an evaluation with fresh fictional data, stop the server and move that file somewhere safe before restarting.

## Deploy on Vercel

1. Import the extracted folder as a Git project. Set the root directory to the folder containing `vercel.json`, `api/`, `public/` and `package.json`. Choose **Other** for the framework. The included configuration verifies the binary with `npm run build`, serves `public/` and bundles the WebAssembly file in the Node function.
2. Create a dedicated Upstash Redis database. Copy the REST URL and write-capable REST token into Vercel's server-side environment variables. Keep test and production databases separate.
3. Set all five variables below for each environment being deployed. Use fresh random values for the passwords and secret. The local demo credentials are only in the development launcher. Never use them for public deployments.
4. Deploy. If you change environment variables, redeploy. Check `/api/health`, then sign in at `/` and `/equipment.html` to verify both credentials and database access. The health endpoint alone only tests the function.

| Variable | Value |
| --- | --- |
| `MANAGEMENT_PASSWORD` | Distinct password of at least 12 characters for username `management` |
| `NAVIGATION_PASSWORD` | Distinct password of at least 12 characters for username `visitor` |
| `SESSION_SECRET` | Random signing secret of at least 32 characters. Generate with `openssl rand -hex 32` |
| `UPSTASH_REDIS_REST_URL` | HTTPS REST endpoint from Upstash |
| `UPSTASH_REDIS_REST_TOKEN` | Read/write REST token from Upstash |

The production entry point has no fallback passwords or in-memory database. It uses a signed, HTTP-only, Secure, SameSite cookie with an eight-hour expiry. The server checks the role for each operation. The two shared accounts are for a classroom demonstration. They do not establish a person's identity or hospital employment. Keep real hospital and patient information out of the app.

Deployment references include [Vercel function configuration](https://vercel.com/docs/project-configuration/vercel-json), [function bundling](https://vercel.com/docs/functions/configuring-functions/advanced-configuration) and the [Upstash REST API](https://upstash.com/docs/redis/features/restapi).

## Evaluation walkthrough

1. Start with `c_core/main.c`. Each request loads the saved state and builds the hospital graph. A new database starts with the original seed data.
2. Sign in as a visitor. Find the path from Main Entrance to Cardiology. It passes through Reception and Elevator. The distance is 75 m and the original rounding rule displays 1.2 minutes. Switch floors to follow the route.
3. As management, block Elevator ↔ Cardiology under **Corridors**. Refresh the visitor map or wait up to 15 seconds with the active route visible. No cross-floor route exists until you restore that corridor. The old Pharmacy to Pediatrics shortcut is absent.
4. On fresh stock, create a Low request for one ECG Machine and a Critical request for 14 Patient Monitors. Allocate twice. The first allocation supplies 12 monitors and leaves two outstanding. The next supplies the ECG Machine because the pending monitors have no stock. The dashboard counts partial requests as pending.
5. Open **DSA demonstration**. Show BFS and DFS from Main Entrance. Explain the queue, call stack and adjacency list. Both traversals skip blocked corridors.

## Source map

| File | What to explain |
| --- | --- |
| `c_core/main.c`, `main.h` | Application entry points, route logging, walking time, corridor changes and traversal |
| `c_core/hospital.c`, `hospital.h` | Original seed data, C records, dashboard totals and six recent events |
| `c_core/graphs.c`, `graphs.h` | Adjacency lists and one shared record per bidirectional corridor |
| `c_core/binary_heap.c`, `binary_heap.h` | Sift up and sift down, with a min or max comparison |
| `c_core/shortest_path.c` | Dijkstra, skipping stale entries and rebuilding the path from predecessors |
| `c_core/traversal.c` | BFS with an array queue and DFS using the call stack |
| `c_core/allocation.c` | Validate requests, rank by urgency, whole waiting minutes and creation order, then allocate available stock |
| `c_core/bridge.c` | WebAssembly exports only. The native C tests link the other modules independently |
| `server/`, `api/[action].js` | WebAssembly host, JSON serialization, role checks, HTTP handling and storage |
| `public/` | Two sign-in pages, responsive CSS, forms, dashboard and schematic SVG maps |
| `scripts/`, `tests/` | Local server, build scripts and automated checks |

The original Python web framework and SQLite adapter are replaced by a small Node bridge. The C code holds the hospital rules. The browser sends JSON to the same origin. A fresh WebAssembly instance processes each operation, using the latest saved state. The Vercel adapter uses an atomic compare-and-set in Redis and retries a conflicting update. The local adapter performs a file replacement. Both keep the event log and allocation records across restarts. The initial archive contained no populated database to migrate.

The versioned snapshot stores values without pointers and allows up to 4,096 requests per dataset. Positive quantities use signed 32-bit integers. The 63-unit seed bounds successful allocations because the original workflow has no restocking. A full request store rejects additions. Change the snapshot version and plan a migration before altering its layout or the seed order.

## Build and verify

```sh
npm run build
npm test
npm run test:native
```

The first command verifies the bundled WebAssembly. The second runs Node's built-in tests, including the HTTP handlers, mocked Redis transport, concurrency and view logic. The third requires a C11 compiler and checks the heaps, graph and all 2,304 location and closure combinations.

After changing the C sources, run the following before deploying.

```sh
npm run wasm
npm test
npm run test:native
```

The rebuild requires a POSIX shell and Clang with the wasm32 target. Check with `clang -print-targets`. The script compiles the modules together in a temporary translation unit so their references resolve in one WebAssembly object. Node provides memory, stack and table imports. The verifier checks that the module loads before replacing `server/core.wasm`. Commit the regenerated binary with your C changes. Vercel needs no C compiler.

During conversion the compiled module matched the original Python route results, including visit order and time estimates, for every ordered pair with all corridors open and with each individual corridor closed. The 32 corresponding BFS and DFS results matched as well. The included tests run without Python.
