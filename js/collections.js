/* RequestLab store — collections, environments and history in localStorage,
   plus {{variable}} substitution. No network calls here. */
(function () {
  "use strict";

  var LS_COLLECTIONS = "requestlab.collections.v1";
  var LS_ENVS = "requestlab.environments.v1";
  var LS_ACTIVE_ENV = "requestlab.activeEnv.v1";
  var LS_HISTORY = "requestlab.history.v1";

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage full or unavailable — app keeps working in memory */
    }
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
  }

  var store = {
    collections: load(LS_COLLECTIONS, []),
    environments: load(LS_ENVS, []),
    activeEnvId: localStorage.getItem(LS_ACTIVE_ENV) || null,
    history: load(LS_HISTORY, []),

    persistCollections: function () { save(LS_COLLECTIONS, this.collections); },
    persistEnvs: function () { save(LS_ENVS, this.environments); },
    persistHistory: function () { save(LS_HISTORY, this.history); },

    activeEnv: function () {
      var env = this.environments.find(function (e) { return e.id === store.activeEnvId; });
      return env || this.environments[0] || null;
    },

    setActiveEnv: function (id) {
      this.activeEnvId = id;
      try { localStorage.setItem(LS_ACTIVE_ENV, id); } catch (e) { /* ignore */ }
    },

    /* Replace {{name}} with the active environment's variables. Unknown
       variables are left as-is so the user can see what is missing. */
    substitute: function (text) {
      if (text == null) return "";
      var env = this.activeEnv();
      var vars = env ? env.variables : {};
      return String(text).replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : m;
      });
    },

    addCollection: function (name) {
      var col = { id: uid("col"), name: name, requests: [] };
      this.collections.push(col);
      this.persistCollections();
      return col;
    },

    deleteCollection: function (id) {
      this.collections = this.collections.filter(function (c) { return c.id !== id; });
      this.persistCollections();
    },

    addRequestToCollection: function (collectionId, req) {
      var col = this.collections.find(function (c) { return c.id === collectionId; });
      if (!col) return null;
      req.id = uid("req");
      col.requests.push(req);
      this.persistCollections();
      return req;
    },

    findRequest: function (requestId) {
      for (var i = 0; i < this.collections.length; i++) {
        var found = this.collections[i].requests.find(function (r) { return r.id === requestId; });
        if (found) return found;
      }
      return null;
    },

    addHistory: function (entry) {
      entry.id = uid("hist");
      entry.at = Date.now();
      this.history.unshift(entry);
      if (this.history.length > 50) this.history.length = 50;
      this.persistHistory();
    },

    clearHistory: function () {
      this.history = [];
      this.persistHistory();
    },

    loadDemo: function () {
      if (!window.REQUESTLAB_DEMO) return false;
      var demo = window.REQUESTLAB_DEMO;
      if (this.environments.length === 0) {
        this.environments = JSON.parse(JSON.stringify(demo.environments));
        this.setActiveEnv(this.environments[0].id);
        this.persistEnvs();
      }
      var exists = this.collections.some(function (c) { return c.name === demo.collections[0].name; });
      if (!exists) {
        this.collections.push(JSON.parse(JSON.stringify(demo.collections[0])));
        this.persistCollections();
      }
      return true;
    }
  };

  /* Seed default environments on first run so {{baseUrl}} works immediately. */
  if (store.environments.length === 0 && window.REQUESTLAB_DEMO) {
    store.environments = JSON.parse(JSON.stringify(window.REQUESTLAB_DEMO.environments));
    store.setActiveEnv(store.environments[0].id);
    store.persistEnvs();
  }

  window.RequestLabStore = store;
})();
