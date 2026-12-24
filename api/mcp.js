import { handleMcpRequest } from "../scripts/agenda-mcp-http.mjs";

function bodyToBuffer(body) {
  if (body === undefined || body === null) return undefined;
  if (Buffer.isBuffer(body)) return body.length > 0 ? body : undefined;
  if (typeof body === "string") return body.length > 0 ? Buffer.from(body) : undefined;
  if (body instanceof Uint8Array) {
    const buffer = Buffer.from(body);
    return buffer.length > 0 ? buffer : undefined;
  }
  return Buffer.from(JSON.stringify(body));
}

async function readBody(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  // A Vercel pode entregar o corpo já parseado (helpers do runtime Node).
  if (req.body !== undefined) return bodyToBuffer(req.body);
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
 * `vercel.json` usa `framework: null` para a Vercel compilar `api/mcp.js` como
 * função Node (o preset React Router ignorava a pasta `api/`). Converte a
 * requisição Node em `Request` Web Standard e delega ao handler MCP.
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
