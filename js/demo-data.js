/* RequestLab demo data — a starter collection and environments.
   All demo requests target public APIs that allow browser (CORS) requests,
   so the demo works out of the box with no keys. */
(function () {
  "use strict";

  window.REQUESTLAB_DEMO = {
    environments: [
      {
        id: "env-local",
        name: "Local",
        variables: { baseUrl: "https://jsonplaceholder.typicode.com", echoUrl: "https://httpbin.org" }
      },
      {
        id: "env-dev",
        name: "Development",
        variables: { baseUrl: "https://jsonplaceholder.typicode.com", echoUrl: "https://httpbin.org" }
      },
      {
        id: "env-prod",
        name: "Production",
        variables: { baseUrl: "https://jsonplaceholder.typicode.com", echoUrl: "https://httpbin.org" }
      }
    ],
    collections: [
      {
        id: "col-demo",
        name: "Demo — JSONPlaceholder",
        requests: [
          {
            id: "req-list-posts",
            name: "List posts",
            method: "GET",
            url: "{{baseUrl}}/posts?_limit=5",
            params: [],
            headers: [],
            bodyType: "none",
            body: "",
            auth: { type: "none" }
          },
          {
            id: "req-get-post",
            name: "Get post #1",
            method: "GET",
            url: "{{baseUrl}}/posts/1",
            params: [],
            headers: [],
            bodyType: "none",
            body: "",
            auth: { type: "none" }
          },
          {
            id: "req-create-post",
            name: "Create a post",
            method: "POST",
            url: "{{baseUrl}}/posts",
            params: [],
            headers: [{ key: "Content-Type", value: "application/json; charset=UTF-8", enabled: true }],
            bodyType: "json",
            body: "{\n  \"title\": \"Hello from RequestLab\",\n  \"body\": \"Sent with fetch() from the browser.\",\n  \"userId\": 1\n}",
            auth: { type: "none" }
          },
          {
            id: "req-echo-headers",
            name: "Echo my headers",
            method: "GET",
            url: "{{echoUrl}}/headers",
            params: [],
            headers: [{ key: "X-RequestLab-Demo", value: "hello", enabled: true }],
            bodyType: "none",
            body: "",
            auth: { type: "none" }
          },
          {
            id: "req-echo-post",
            name: "Echo a POST body",
            method: "POST",
            url: "{{echoUrl}}/post",
            params: [],
            headers: [{ key: "Content-Type", value: "application/json", enabled: true }],
            bodyType: "json",
            body: "{\n  \"tool\": \"RequestLab\",\n  \"v\": 1\n}",
            auth: { type: "none" }
          }
        ]
      }
    ]
  };
})();
