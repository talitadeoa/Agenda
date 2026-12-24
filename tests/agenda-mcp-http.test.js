import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import handler from "../api/mcp.js";
import {
  extractBearerToken,
  handleMcpRequest,
  isAuthorized,
} from "../scripts/agenda-mcp-http.mjs";

const TOKEN = "token-de-teste";
const ENDPOINT = "https://agenda.example.com/mcp";

function post(body, headers = {}) {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${TOKEN}`,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function initializeRequest() {
  return post({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "teste", version: "1.0.0" },
    },
  });
}

test("extractBearerToken accepts Bearer case-insensitively and rejects other schemes", () => {
  assert.equal(extractBearerToken("Bearer abc"), "abc");
  assert.equal(extractBearerToken("bearer   abc  "), "abc");
  assert.equal(extractBearerToken("Basic abc"), "");
  assert.equal(extractBearerToken(undefined), "");
});

test("isAuthorized checks Authorization Bearer and X-API-Key", () => {
  const bearer = new Request(ENDPOINT, { headers: { authorization: `Bearer ${TOKEN}` } });
  const apiKey = new Request(ENDPOINT, { headers: { "x-api-key": TOKEN } });
  const wrong = new Request(ENDPOINT, { headers: { authorization: "Bearer nope" } });
  const none = new Request(ENDPOINT);

  assert.equal(isAuthorized(bearer, TOKEN), true);
  assert.equal(isAuthorized(apiKey, TOKEN), true);
  assert.equal(isAuthorized(wrong, TOKEN), false);
  assert.equal(isAuthorized(none, TOKEN), false);
  assert.equal(isAuthorized(bearer, ""), false);
});

test("remote handler fails closed without MCP_AUTH_TOKEN", async () => {
  const response = await handleMcpRequest(initializeRequest(), { token: "" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /MCP_AUTH_TOKEN/);
});

test("remote handler rejects missing or wrong token with 401 and WWW-Authenticate", async () => {
  const missing = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, { authorization: "" }),
    { token: TOKEN },
  );
  assert.equal(missing.status, 401);
  assert.match(missing.headers.get("www-authenticate") || "", /Bearer/);

  const wrong = await handleMcpRequest(
    post(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { authorization: "Bearer errado" },
    ),
    { token: TOKEN },
  );
  assert.equal(wrong.status, 401);
});

test("remote handler rejects non-POST methods with 405 and Allow: POST", async () => {
  const get = new Request(ENDPOINT, {
    method: "GET",
    headers: { authorization: `Bearer ${TOKEN}`, accept: "text/event-stream" },
  });
  const response = await handleMcpRequest(get, { token: TOKEN });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
});

test("remote handler answers initialize over stateless Streamable HTTP", async () => {
  const response = await handleMcpRequest(initializeRequest(), { token: TOKEN });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /application\/json/);
  const payload = await response.json();
  assert.equal(payload.result.serverInfo.name, "agenda");
  assert.ok(payload.result.capabilities.tools);
});

test("remote handler exposes tools/list and requires auth for it too", async () => {
  const unauthorized = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, { authorization: "" }),
    { token: TOKEN },
  );
  assert.equal(unauthorized.status, 401);

  const response = await handleMcpRequest(
    post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    { token: TOKEN },
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  const names = payload.result.tools.map((tool) => tool.name);
  assert.ok(names.includes("agenda_today"));
  assert.ok(names.includes("agenda_schema"));
});

function invokeVercelHandler({ method = "POST", body, headers = {} }) {
  return new Promise((resolve) => {
    const req = Readable.from(body ? [Buffer.from(body)] : []);
    Object.assign(req, {
      method,
      url: "/api/mcp",
      headers: { host: "agenda.example.com", ...headers },
    });
    const res = {
      statusCode: 0,
      headers: {},
      setHeader(key, value) {
        this.headers[key.toLowerCase()] = value;
      },
      end(payload) {
        resolve({
          status: this.statusCode,
          headers: this.headers,
          text: payload?.toString() || "",
        });
      },
    };
    handler(req, res);
  });
}

test("Vercel Node handler bridges request/response and fails closed without token", async () => {
  const previous = process.env.MCP_AUTH_TOKEN;
  delete process.env.MCP_AUTH_TOKEN;
  try {
    const response = await invokeVercelHandler({ body: "{}" });
    assert.equal(response.status, 503);
    assert.match(response.text, /MCP_AUTH_TOKEN/);
  } finally {
    if (previous !== undefined) process.env.MCP_AUTH_TOKEN = previous;
  }
});

test("Vercel Node handler answers initialize with bearer token", async () => {
  const previous = process.env.MCP_AUTH_TOKEN;
  process.env.MCP_AUTH_TOKEN = TOKEN;
  try {
    const response = await invokeVercelHandler({
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "teste", version: "1.0.0" },
        },
      }),
      headers: {
        authorization: `Bearer ${TOKEN}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
    });
    assert.equal(response.status, 200);
    assert.match(response.headers["content-type"] || "", /application\/json/);
    assert.match(response.text, /"name":"agenda"/);
  } finally {
    if (previous === undefined) delete process.env.MCP_AUTH_TOKEN;
    else process.env.MCP_AUTH_TOKEN = previous;
  }
});
