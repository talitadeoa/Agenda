import { handleMcpRequest } from "../scripts/agenda-mcp-http.mjs";

async function readBody(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const body = Buffer.concat(chunks);
  return body.length > 0 ? body : undefined;
}

/**
 * Entrada da função serverless na Vercel (Node.js).
 *
 * O preset React Router da Vercel não compila a pasta `api/`; o build
 * (`scripts/build-vercel-mcp.mjs`) empacota este arquivo em
 * `.vercel/output/functions/api/mcp.func`. Converte a requisição Node em
 * `Request` Web Standard e delega ao handler MCP.
 */
export default async function handler(req, res) {
  try {
    const host = req.headers.host || "localhost";
    const url = new URL(req.url || "/api/mcp", `https://${host}`);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, value);
      }
    }

    const request = new Request(url, {
      method: req.method,
      headers,
      body: await readBody(req),
    });
    const response = await handleMcpRequest(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ error: String(error?.message || error) }));
  }
}
