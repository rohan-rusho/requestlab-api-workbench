# RequestLab — API Testing & Debugging Client

A free, in-browser API testing and debugging client. Send REST requests, manage
environments and collections, inspect responses, and test WebSockets — no install,
no sign-up, no server. Everything runs in your browser; requests go directly from
your browser to the API.

## Features

- **Request builder** — GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS; URL bar with
  `{{variable}}` support; query params table; headers table; body editor
  (JSON with validation + formatting, raw text, form-encoded).
- **Auth** — No auth, Bearer token, Basic auth, API key (header or query param).
- **Environments** — Local / Development / Production out of the box; add your own.
  Variables like `{{baseUrl}}` are replaced in the URL, headers and body before sending.
- **Collections** — save requests into folders, run them with one click, rename and
  delete. Stored in `localStorage`.
- **Response inspector** — status, time, size, headers table, pretty/raw JSON body
  viewer, copy and download.
- **History** — last 50 requests with method, URL and status; click to re-run.
- **WebSocket tester** — connect to any `ws://` / `wss://` server, send messages,
  live message log. Try the public echo server `wss://echo.websocket.events`.
- **Demo collection** — one click loads working requests against
  [JSONPlaceholder](https://jsonplaceholder.typicode.com) and
  [httpbin.org](https://httpbin.org), both CORS-friendly.

## Honest limitation: CORS

A browser client is subject to the target API's CORS policy; a desktop client
(Postman, Insomnia) is not. If an API does not send `Access-Control-Allow-Origin`,
the browser blocks the response and RequestLab will tell you so in plain words.
The demo collection only uses APIs that allow browser requests. For APIs that
refuse browsers, use a CORS proxy or the desktop client — that is a browser
rule, not a RequestLab bug.

## Run it

Open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

No build step, no dependencies, no API keys.

## Deploy (GitHub Pages)

Settings → Pages → Deploy from a branch → `main`, `/ (root)`. The site is live at
`https://<your-username>.github.io/requestlab-api-workbench/`.

## Tech

- Plain HTML / CSS / JavaScript — no framework, no build step.
- REST via `fetch()`; WebSocket via the native `WebSocket` API.
- Persistence in `localStorage` (collections, environments, history).
- Fonts: Inter + JetBrains Mono (Google Fonts).

## Project structure

```
requestlab-api-workbench/
  index.html            — workspace layout
  css/style.css         — dark Postman-inspired theme
  js/app.js             — request builder, fetch, response rendering
  js/collections.js     — store: collections, environments, history
  js/websocket.js       — WebSocket tester
  js/demo-data.js       — demo collection + environments
```

## v1.1 ideas (not in v1)

- Import/export collections (Postman JSON)
- Code snippets (curl / fetch)
- Response charts
- Request chaining from a previous response

## License

MIT — see [LICENSE](LICENSE).
