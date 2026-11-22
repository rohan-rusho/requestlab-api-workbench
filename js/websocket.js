/* RequestLab WebSocket tester — native browser WebSocket, no libraries. */
(function () {
  "use strict";

  var socket = null;

  function $(id) { return document.getElementById(id); }

  function setStatus(text, cls) {
    var el = $("wsStatus");
    el.textContent = text;
    el.className = "ws-status " + cls;
  }

  function logLine(text, cls) {
    var log = $("wsLog");
    var line = document.createElement("div");
    if (cls) line.className = cls;
    var time = new Date().toLocaleTimeString();
    line.textContent = "[" + time + "] " + text;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    $("wsEmpty").classList.add("hidden");
  }

  function setConnected(connected) {
    $("wsConnectBtn").disabled = connected;
    $("wsDisconnectBtn").disabled = !connected;
    $("wsSendBtn").disabled = !connected;
    $("wsUrlInput").disabled = connected;
  }

  function connect() {
    var url = $("wsUrlInput").value.trim();
    if (!url) {
      logLine("Enter a WebSocket URL first, e.g. wss://echo.websocket.events", "ws-info");
      return;
    }
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      logLine("Already connected — disconnect first.", "ws-info");
      return;
    }
    try {
      socket = new WebSocket(url);
    } catch (err) {
      setStatus("Error", "error");
      logLine("Could not open socket: " + err.message, "ws-info");
      return;
    }
    setStatus("Connecting…", "disconnected");
    logLine("Connecting to " + url + " …", "ws-info");

    socket.addEventListener("open", function () {
      setStatus("Connected", "connected");
      setConnected(true);
      logLine("Connected to " + url, "ws-info");
    });

    socket.addEventListener("message", function (event) {
      logLine("Received: " + event.data, "ws-in");
    });

    socket.addEventListener("close", function (event) {
      setStatus("Disconnected", "disconnected");
      setConnected(false);
      logLine("Closed" + (event.code ? " (code " + event.code + ")" : "") + (event.reason ? " — " + event.reason : ""), "ws-info");
      socket = null;
    });

    socket.addEventListener("error", function () {
      setStatus("Error", "error");
      logLine("Socket error — the server may be down, or the URL may be wrong.", "ws-info");
    });
  }

  function disconnect() {
    if (socket) socket.close();
  }

  function sendMessage() {
    var msg = $("wsMsgInput").value;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      logLine("Not connected.", "ws-info");
      return;
    }
    socket.send(msg);
    logLine("Sent: " + msg, "ws-out");
    $("wsMsgInput").value = "";
    $("wsMsgInput").focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    $("wsConnectBtn").addEventListener("click", connect);
    $("wsDisconnectBtn").addEventListener("click", disconnect);
    $("wsSendBtn").addEventListener("click", sendMessage);
    $("wsMsgInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") sendMessage();
    });
    $("wsUrlInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") connect();
    });
    $("wsClearBtn").addEventListener("click", function () {
      $("wsLog").innerHTML = "";
      $("wsEmpty").classList.remove("hidden");
    });
  });
})();
