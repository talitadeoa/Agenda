#!/usr/bin/env node
/**
 * Transporte HTTP (Streamable HTTP, stateless) do servidor MCP "agenda".
 *
 * Usado pela função da Vercel (`api/mcp.js`) e por `pnpm run mcp:http` para
 * testar localmente. A autenticação é um bearer token fixo (`MCP_AUTH_TOKEN`);
 * sem ele o endpoint falha fechado (503). O stdio continua em
 * `scripts/agenda-mcp.mjs`.
 */

import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { createServer } from "./agenda-mcp.mjs";

const IS_MAIN =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

export function extractBearerToken(header) {
  if (typeof header !== "string") return "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : "";
}

function timingSafeEqualStrings(a, b) {
  const ah = crypto.createHash("sha256").update(String(a)).digest();
  const bh = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ah, bh);
}

export function isAuthorized(request, expectedToken) {
  if (!expectedToken) return false;
  const provided =
    extractBearerToken(request.headers.get("authorization")) ||
    (request.headers.get("x-api-key") || "").trim();
  if (!provided) return false;
  return timingSafeEqualStrings(provided, expectedToken);
}

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

export async function handleMcpRequest(request, options = {}) {
  const expectedToken = options.token ?? process.env.MCP_AUTH_TOKEN ?? "";
  if (!expectedToken) {
    return jsonResponse(503, {
      error: "Servidor MCP remoto sem MCP_AUTH_TOKEN configurado.",
    });
  }
  if (!isAuthorized(request, expectedToken)) {
    return jsonResponse(
      401,
      { error: "Não autorizado. Envie Authorization: Bearer <MCP_AUTH_TOKEN>." },
      { "WWW-Authenticate": 'Bearer realm="agenda-mcp"' },
    );
  }
  if (request.method !== "POST") {
    return jsonResponse(
      405,
      { error: "Use POST. O servidor remoto roda em modo stateless (sem SSE)." },
      { Allow: "POST" },
    );
  }

  // Stateless: um servidor/transporte novo por requisição, sem sessão em memória.
  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("[agenda-mcp-http]", error?.message || error);
    return jsonResponse(500, { error: `Erro interno: ${String(error?.message || error)}` });
  } finally {
    try {
      await transport.close();
    } catch {
      // transporte já fechado
    }
    try {
      await server.close();
    } catch {
      // servidor já fechado
    }
  }
}

if (IS_MAIN) {
  const port = Number(process.env.MCP_HTTP_PORT || process.env.PORT || 8787);
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/mcp", `http://${req.headers.host || "localhost"}`);
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);
      const request = new Request(url, { method: req.method, headers: req.headers, body });
      const response = await handleMcpRequest(request);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: String(error?.message || error) }));
    }
  });
  server.listen(port, () => {
    console.error(`MCP HTTP (agenda) em http://localhost:${port}/mcp`);
    if (!process.env.MCP_AUTH_TOKEN) {
      console.error("Aviso: MCP_AUTH_TOKEN ausente — todas as requisições retornam 503.");
    }
  });
}
