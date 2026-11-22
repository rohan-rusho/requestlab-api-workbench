/* RequestLab main app — request builder, fetch, response rendering,
   collections/history UI, environments. Runs entirely in the browser. */
(function () {
  "use strict";

  var store = window.RequestLabStore;

  function $(id) { return document.getElementById(id); }
  function $$ (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var lastResponseText = "";
  var lastResponseIsJson = false;

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, 2600);
  }

  /* ---------------- key/value rows ---------------- */
  function kvRow(key, value, enabled) {
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td><input type="checkbox" class="kv-enabled" aria-label="Include row"></td>' +
      '<td><input type="text" class="kv-key" placeholder="key" spellcheck="false"></td>' +
      '<td><input type="text" class="kv-value" placeholder="value" spellcheck="false"></td>' +
      '<td><button type="button" class="row-del" title="Remove row" aria-label="Remove row">&times;</button></td>';
    tr.querySelector(".kv-enabled").checked = enabled !== false;
    tr.querySelector(".kv-key").value = key || "";
    tr.querySelector(".kv-value").value = value || "";
    tr.querySelector(".row-del").addEventListener("click", function () { tr.remove(); });
    return tr;
  }

  function addKvRow(tbodyId, key, value, enabled) {
    $(tbodyId).appendChild(kvRow(key, value, enabled));
  }

  function readKvRows(tbodyId) {
    return $$("tr", $(tbodyId)).map(function (tr) {
      return {
        enabled: tr.querySelector(".kv-enabled").checked,
        key: tr.querySelector(".kv-key").value.trim(),
        value: tr.querySelector(".kv-value").value
      };
    }).filter(function (row) { return row.key !== ""; });
  }

  function setKvRows(tbodyId, rows) {
    $(tbodyId).innerHTML = "";
    (rows && rows.length ? rows : [{ key: "", value: "", enabled: true }]).forEach(function (r) {
      addKvRow(tbodyId, r.key, r.value, r.enabled);
    });
  }

  /* ---------------- tabs ---------------- */
  function wireTabs(tabSelector, panelPrefix, attr) {
    $$(tabSelector).forEach(function (tab) {
      tab.addEventListener("click", function () {
        $$(tabSelector).forEach(function (t) { t.classList.remove("active"); });
        tab.classList.add("active");
        var name = tab.getAttribute(attr);
        $$("[id^='" + panelPrefix + "']").forEach(function (p) { p.classList.add("hidden"); });
        var panel = $(panelPrefix + name);
        if (panel) panel.classList.remove("hidden");
      });
    });
  }

  /* ---------------- environments ---------------- */
  function renderEnvSelect() {
    var sel = $("envSelect");
    sel.innerHTML = "";
    store.environments.forEach(function (env) {
      var opt = document.createElement("option");
      opt.value = env.id;
      opt.textContent = env.name;
      sel.appendChild(opt);
    });
    var active = store.activeEnv();
    if (active) sel.value = active.id;
  }

  function renderEnvModal() {
    var list = $("envList");
    list.innerHTML = "";
    store.environments.forEach(function (env) {
      var block = document.createElement("div");
      block.className = "env-block";
      var title = document.createElement("h3");
      title.textContent = env.name;
      block.appendChild(title);
      Object.keys(env.variables).forEach(function (name) {
        var row = document.createElement("div");
        row.className = "env-var-row";
        var k = document.createElement("input");
        k.className = "text-input"; k.value = name; k.setAttribute("data-var-name", "1");
        k.addEventListener("change", function () {
          var v = row.querySelector("[data-var-value]").value;
          delete env.variables[name];
          env.variables[k.value.trim()] = v;
          store.persistEnvs();
          renderEnvModal();
        });
        var v = document.createElement("input");
        v.className = "text-input"; v.value = env.variables[name]; v.setAttribute("data-var-value", "1");
        v.addEventListener("change", function () {
          env.variables[name] = v.value;
          store.persistEnvs();
        });
        var del = document.createElement("button");
        del.className = "btn btn-ghost btn-sm"; del.type = "button"; del.textContent = "Delete";
        del.addEventListener("click", function () {
          delete env.variables[name];
          store.persistEnvs();
          renderEnvModal();
        });
        row.appendChild(k); row.appendChild(v); row.appendChild(del);
        block.appendChild(row);
      });
      var addVar = document.createElement("button");
      addVar.className = "btn btn-ghost btn-sm"; addVar.type = "button"; addVar.textContent = "+ Variable";
      addVar.addEventListener("click", function () {
        var n = "var" + (Object.keys(env.variables).length + 1);
        env.variables[n] = "";
        store.persistEnvs();
        renderEnvModal();
      });
      block.appendChild(addVar);
      list.appendChild(block);
    });
  }

  /* ---------------- collections sidebar ---------------- */
  function renderCollections() {
    var list = $("collectionsList");
    list.innerHTML = "";
    $("collectionsEmpty").classList.toggle("hidden", store.collections.length > 0);
    store.collections.forEach(function (col) {
      var wrap = document.createElement("div");
      wrap.className = "collection";
      var head = document.createElement("div");
      head.className = "collection-head";
      var label = document.createElement("span");
      label.textContent = "\u25BE " + col.name + " (" + col.requests.length + ")";
      var del = document.createElement("button");
      del.className = "collection-del"; del.type = "button"; del.textContent = "\u00D7";
      del.title = "Delete collection";
      del.addEventListener("click", function (e) {
        e.stopPropagation();
        if (window.confirm("Delete collection '" + col.name + "' and its " + col.requests.length + " saved requests?")) {
          store.deleteCollection(col.id);
          renderCollections();
        }
      });
      head.appendChild(label); head.appendChild(del);
      wrap.appendChild(head);
      col.requests.forEach(function (req) {
        var btn = document.createElement("button");
        btn.className = "saved-request"; btn.type = "button";
        var badge = document.createElement("span");
        badge.className = "method-badge " + req.method;
        badge.textContent = req.method;
        var name = document.createElement("span");
        name.className = "req-name";
        name.textContent = req.name;
        btn.appendChild(badge); btn.appendChild(name);
        btn.addEventListener("click", function () { loadRequest(req); });
        wrap.appendChild(btn);
      });
      list.appendChild(wrap);
    });
  }

  function renderHistory() {
    var list = $("historyList");
    list.innerHTML = "";
    $("historyEmpty").classList.toggle("hidden", store.history.length > 0);
    store.history.forEach(function (entry) {
      var btn = document.createElement("button");
      btn.className = "history-item"; btn.type = "button";
      var badge = document.createElement("span");
      badge.className = "method-badge " + entry.method;
      badge.textContent = entry.method;
      var url = document.createElement("span");
      url.className = "hist-url";
      url.textContent = entry.url;
      var status = document.createElement("span");
      status.className = "hist-status " + (entry.status >= 200 && entry.status < 400 ? "ok" : "err");
      status.textContent = entry.status ? entry.status : "ERR";
      btn.appendChild(badge); btn.appendChild(url); btn.appendChild(status);
      btn.addEventListener("click", function () { loadRequest(entry.request); });
      list.appendChild(btn);
    });
  }

  /* ---------------- load / collect current request ---------------- */
  function currentRequest() {
    var bodyType = "none";
    var radio = document.querySelector('input[name="bodyType"]:checked');
    if (radio) bodyType = radio.value;
    return {
      name: "",
      method: $("methodSelect").value,
      url: $("urlInput").value,
      params: readKvRows("paramsBody"),
      headers: readKvRows("headersBody"),
      bodyType: bodyType,
      body: $("bodyInput").value,
      auth: readAuth()
    };
  }

  function readAuth() {
    var type = $("authType").value;
    if (type === "bearer") return { type: "bearer", token: $("bearerToken").value };
    if (type === "basic") return { type: "basic", username: $("basicUser").value, password: $("basicPass").value };
    if (type === "apikey") return { type: "apikey", name: $("apikeyName").value, value: $("apikeyValue").value, in: $("apikeyIn").value };
    return { type: "none" };
  }

  function applyAuth(auth) {
    auth = auth || { type: "none" };
    $("authType").value = auth.type || "none";
    $("authBearer").classList.toggle("hidden", auth.type !== "bearer");
    $("authBasic").classList.toggle("hidden", auth.type !== "basic");
    $("authApikey").classList.toggle("hidden", auth.type !== "apikey");
    if (auth.type === "bearer") $("bearerToken").value = auth.token || "";
    if (auth.type === "basic") {
      $("basicUser").value = auth.username || "";
      $("basicPass").value = auth.password || "";
    }
    if (auth.type === "apikey") {
      $("apikeyName").value = auth.name || "";
      $("apikeyValue").value = auth.value || "";
      $("apikeyIn").value = auth.in || "header";
    }
  }

  function loadRequest(req) {
    $("methodSelect").value = req.method || "GET";
    $("urlInput").value = req.url || "";
    setKvRows("paramsBody", req.params);
    setKvRows("headersBody", req.headers);
    var bodyType = req.bodyType || "none";
    var radio = document.querySelector('input[name="bodyType"][value="' + bodyType + '"]');
    if (radio) radio.checked = true;
    $("bodyInput").value = req.body || "";
    applyAuth(req.auth);
    $("bodyError").classList.add("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("urlInput").focus();
  }

  /* ---------------- sending ---------------- */
  function buildUrl() {
    var raw = store.substitute($("urlInput").value.trim());
    var params = readKvRows("paramsBody").filter(function (p) { return p.enabled; });
    if (!params.length) return raw;
    var sep = raw.indexOf("?") === -1 ? "?" : "&";
    var qs = params.map(function (p) {
      return encodeURIComponent(store.substitute(p.key)) + "=" + encodeURIComponent(store.substitute(p.value));
    }).join("&");
    return raw + sep + qs;
  }

  function buildHeaders() {
    var headers = {};
    readKvRows("headersBody").filter(function (h) { return h.enabled; }).forEach(function (h) {
      headers[store.substitute(h.key)] = store.substitute(h.value);
    });
    var auth = readAuth();
    if (auth.type === "bearer" && auth.token) headers["Authorization"] = "Bearer " + auth.token;
    if (auth.type === "basic") headers["Authorization"] = "Basic " + btoa(auth.username + ":" + auth.password);
    if (auth.type === "apikey" && auth.name && auth.value && auth.in === "header") {
      headers[auth.name] = auth.value;
    }
    return headers;
  }

  function buildBody() {
    var bodyType = (document.querySelector('input[name="bodyType"]:checked') || {}).value || "none";
    var raw = store.substitute($("bodyInput").value);
    if (bodyType === "none" || !raw.trim()) return { body: undefined, contentType: null };
    if (bodyType === "json") {
      try {
        JSON.parse(raw);
      } catch (e) {
        $("bodyError").textContent = "Invalid JSON: " + e.message;
        $("bodyError").classList.remove("hidden");
        return { error: true };
      }
      $("bodyError").classList.add("hidden");
      return { body: raw, contentType: "application/json" };
    }
    if (bodyType === "form") return { body: raw, contentType: "application/x-www-form-urlencoded" };
    return { body: raw, contentType: "text/plain" };
  }

  function showResponseLoading(show) {
    $("responseEmpty").classList.add("hidden");
    $("responseError").classList.add("hidden");
    $("responseContent").classList.add("hidden");
    $("responseLoading").classList.toggle("hidden", !show);
  }

  function showResponseError(title, detail) {
    showResponseLoading(false);
    var el = $("responseError");
    el.innerHTML = "";
    var strong = document.createElement("strong");
    strong.textContent = title;
    var p = document.createElement("p");
    p.textContent = detail;
    el.appendChild(strong);
    el.appendChild(p);
    el.classList.remove("hidden");
  }

  function setMeta(status, ms, size) {
    var meta = $("responseMeta");
    meta.innerHTML = "";
    function pill(text, cls) {
      var s = document.createElement("span");
      s.className = "meta-pill" + (cls ? " " + cls : "");
      s.textContent = text;
      meta.appendChild(s);
    }
    if (status != null) pill(status, status >= 200 && status < 400 ? "ok" : "err");
    if (ms != null) pill(ms + " ms");
    if (size != null) pill(size);
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function renderResponseBody(text, isJson) {
    lastResponseText = text;
    lastResponseIsJson = isJson;
    var pretty = text;
    if (isJson) {
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* keep raw */ }
    }
    $("responseBody").textContent = pretty;
  }

  function sendRequest() {
    var method = $("methodSelect").value;
    var url = buildUrl();
    if (!url) {
      toast("Enter a URL first.");
      $("urlInput").focus();
      return;
    }
    var parsed;
    try {
      parsed = new URL(url);
    } catch (e) {
      showResponseError("That URL does not look valid.", "Check it starts with http:// or https:// — for example https://jsonplaceholder.typicode.com/posts");
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      showResponseError("Only http:// and https:// URLs can be sent from the browser.", "You entered a " + parsed.protocol + " URL.");
      return;
    }
    var built = buildBody();
    if (built.error) return;
    var headers = buildHeaders();
    if (built.contentType && !headers["Content-Type"]) headers["Content-Type"] = built.contentType;
    var auth = readAuth();
    if (auth.type === "apikey" && auth.name && auth.value && auth.in === "query") {
      var sep = url.indexOf("?") === -1 ? "?" : "&";
      url += sep + encodeURIComponent(auth.name) + "=" + encodeURIComponent(auth.value);
    }

    showResponseLoading(true);
    $("sendBtn").disabled = true;
    var started = performance.now();
    var options = { method: method, headers: headers };
    if (built.body !== undefined && method !== "GET" && method !== "HEAD") options.body = built.body;

    fetch(url, options).then(function (resp) {
      var ms = Math.round(performance.now() - started);
      return resp.text().then(function (text) {
        var contentType = resp.headers.get("content-type") || "";
        var isJson = contentType.indexOf("json") !== -1;
        showResponseLoading(false);
        setMeta(resp.status + " " + resp.statusText, ms, formatSize(new Blob([text]).size));
        var tbody = $("responseHeadersBody");
        tbody.innerHTML = "";
        resp.headers.forEach(function (value, name) {
          var tr = document.createElement("tr");
          var a = document.createElement("td"); a.textContent = name;
          var b = document.createElement("td"); b.textContent = value;
          tr.appendChild(a); tr.appendChild(b);
          tbody.appendChild(tr);
        });
        renderResponseBody(text, isJson);
        $("responseContent").classList.remove("hidden");
        store.addHistory({
          method: method,
          url: url,
          status: resp.status,
          request: currentRequest()
        });
        renderHistory();
      });
    }).catch(function (err) {
      showResponseLoading(false);
      setMeta(null, Math.round(performance.now() - started), null);
      store.addHistory({ method: method, url: url, status: 0, request: currentRequest() });
      renderHistory();
      var isCors = err instanceof TypeError;
      showResponseError(
        isCors ? "The request was blocked before it got an answer." : "Request failed: " + err.message,
        isCors
          ? "This usually means the API does not allow browser requests (CORS), the server is down, or you are offline. The request never left your browser with a readable answer — try one of the demo requests, which use APIs that allow browser calls."
          : "Check the URL and your connection, then try again."
      );
    }).finally(function () {
      $("sendBtn").disabled = false;
    });
  }

  /* ---------------- save flow ---------------- */
  function openSaveModal() {
    var sel = $("saveCollection");
    sel.innerHTML = "";
    store.collections.forEach(function (col) {
      var opt = document.createElement("option");
      opt.value = col.id;
      opt.textContent = col.name;
      sel.appendChild(opt);
    });
    if (!store.collections.length) {
      var col = store.addCollection("My Collection");
      var opt2 = document.createElement("option");
      opt2.value = col.id;
      opt2.textContent = col.name;
      sel.appendChild(opt2);
      renderCollections();
    }
    $("saveName").value = "";
    $("saveModal").classList.remove("hidden");
    $("saveName").focus();
  }

  /* ---------------- init ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    /* seed blank rows */
    setKvRows("paramsBody", []);
    setKvRows("headersBody", [{ key: "Content-Type", value: "application/json", enabled: false }]);

    renderEnvSelect();
    renderCollections();
    renderHistory();

    /* sidebar tabs */
    $("tabCollections").addEventListener("click", function () {
      $("tabCollections").classList.add("active");
      $("tabHistory").classList.remove("active");
      $("collectionsPane").classList.remove("hidden");
      $("historyPane").classList.add("hidden");
    });
    $("tabHistory").addEventListener("click", function () {
      $("tabHistory").classList.add("active");
      $("tabCollections").classList.remove("active");
      $("historyPane").classList.remove("hidden");
      $("collectionsPane").classList.add("hidden");
    });

    /* mode tabs */
    $("modeHttp").addEventListener("click", function () {
      $("modeHttp").classList.add("active");
      $("modeWs").classList.remove("active");
      $("httpPane").classList.remove("hidden");
      $("wsPane").classList.add("hidden");
    });
    $("modeWs").addEventListener("click", function () {
      $("modeWs").classList.add("active");
      $("modeHttp").classList.remove("active");
      $("wsPane").classList.remove("hidden");
      $("httpPane").classList.add("hidden");
    });

    wireTabs(".request-tab", "rtab-", "data-rtab");
    wireTabs(".response-tab", "restab-", "data-restab");

    /* request actions */
    $("sendBtn").addEventListener("click", sendRequest);
    $("urlInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") sendRequest();
    });
    $("addParamBtn").addEventListener("click", function () { addKvRow("paramsBody", "", "", true); });
    $("addHeaderBtn").addEventListener("click", function () { addKvRow("headersBody", "", "", true); });

    $("formatJsonBtn").addEventListener("click", function () {
      try {
        var parsed = JSON.parse($("bodyInput").value);
        $("bodyInput").value = JSON.stringify(parsed, null, 2);
        $("bodyError").classList.add("hidden");
      } catch (e) {
        $("bodyError").textContent = "Invalid JSON: " + e.message;
        $("bodyError").classList.remove("hidden");
      }
    });

    /* auth visibility */
    $("authType").addEventListener("change", function () { applyAuth(readAuth()); });

    /* response actions */
    $("prettyBtn").addEventListener("click", function () {
      if (!lastResponseIsJson) { toast("Response is not JSON."); return; }
      try { $("responseBody").textContent = JSON.stringify(JSON.parse(lastResponseText), null, 2); } catch (e) { /* keep */ }
    });
    $("rawBtn").addEventListener("click", function () {
      $("responseBody").textContent = lastResponseText;
    });
    $("copyRespBtn").addEventListener("click", function () {
      var text = $("responseBody").textContent;
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast("Response copied."); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        toast("Response copied.");
      }
    });
    $("downloadRespBtn").addEventListener("click", function () {
      var text = $("responseBody").textContent;
      if (!text) return;
      var blob = new Blob([text], { type: lastResponseIsJson ? "application/json" : "text/plain" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "requestlab-response." + (lastResponseIsJson ? "json" : "txt");
      a.click();
      URL.revokeObjectURL(a.href);
    });

    /* collections toolbar */
    $("newCollectionBtn").addEventListener("click", function () {
      var name = window.prompt("Collection name:", "My Collection");
      if (name && name.trim()) {
        store.addCollection(name.trim());
        renderCollections();
      }
    });
    $("loadDemoBtn").addEventListener("click", function () {
      store.loadDemo();
      renderEnvSelect();
      renderCollections();
      toast("Demo collection loaded.");
    });
    $("clearHistoryBtn").addEventListener("click", function () {
      store.clearHistory();
      renderHistory();
    });

    /* environments */
    $("envSelect").addEventListener("change", function () {
      store.setActiveEnv($("envSelect").value);
    });
    $("manageEnvsBtn").addEventListener("click", function () {
      renderEnvModal();
      $("envModal").classList.remove("hidden");
    });
    $("closeEnvBtn").addEventListener("click", function () {
      $("envModal").classList.add("hidden");
      renderEnvSelect();
    });
    $("addEnvBtn").addEventListener("click", function () {
      var name = window.prompt("Environment name:", "Staging");
      if (name && name.trim()) {
        var env = { id: "env-" + Date.now().toString(36), name: name.trim(), variables: { baseUrl: "" } };
        store.environments.push(env);
        store.persistEnvs();
        renderEnvModal();
        renderEnvSelect();
      }
    });

    /* save flow */
    $("saveRequestBtn").addEventListener("click", openSaveModal);
    $("cancelSaveBtn").addEventListener("click", function () { $("saveModal").classList.add("hidden"); });
    $("confirmSaveBtn").addEventListener("click", function () {
      var name = $("saveName").value.trim();
      if (!name) { toast("Give the request a name first."); $("saveName").focus(); return; }
      var req = currentRequest();
      req.name = name;
      store.addRequestToCollection($("saveCollection").value, req);
      $("saveModal").classList.add("hidden");
      renderCollections();
      toast("Saved to collection.");
    });

    /* close modals on backdrop click */
    $$(".modal").forEach(function (m) {
      m.addEventListener("click", function (e) {
        if (e.target === m) m.classList.add("hidden");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") $$(".modal").forEach(function (m) { m.classList.add("hidden"); });
    });
  });
})();
