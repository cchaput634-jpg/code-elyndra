// Cloudflare Worker bridging the Elyndra frontend with an R2 bucket.
// Free tier: 100,000 requests/day + 10 GB R2 storage + unlimited free egress.
//
// Bindings expected in Cloudflare (wrangler.toml or Dashboard -> Settings -> Bindings):
//   - R2 bucket binding named: ELYNDRA_BUCKET
//   - Optional secret/var:     UPLOAD_TOKEN (if set, PUT/DELETE require header X-Upload-Token)
//   - Optional var:            ALLOWED_ORIGIN (defaults to "*")

function corsHeaders(request, env) {
  const origin = env.ALLOWED_ORIGIN || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, HEAD, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Upload-Token',
    'Access-Control-Max-Age': '86400',
  }
}

function isAuthorized(request, env) {
  if (!env.UPLOAD_TOKEN) return true
  return request.headers.get('X-Upload-Token') === env.UPLOAD_TOKEN
}

function extractKey(url) {
  const prefix = '/files/'
  if (!url.pathname.startsWith(prefix)) return null
  const raw = decodeURIComponent(url.pathname.slice(prefix.length))
  // Basic path traversal guard
  if (!raw || raw.includes('..') || raw.startsWith('/')) return null
  return raw
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors })
    }

    const url = new URL(request.url)

    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    const key = extractKey(url)
    if (!key) {
      return new Response('Not found', { status: 404, headers: cors })
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      const obj = await env.ELYNDRA_BUCKET.get(key)
      if (!obj) {
        return new Response('Not found', { status: 404, headers: cors })
      }
      const headers = new Headers(cors)
      obj.writeHttpMetadata(headers)
      headers.set('etag', obj.httpEtag)
      headers.set('Cache-Control', 'public, max-age=31536000, immutable')
      return new Response(request.method === 'HEAD' ? null : obj.body, { headers })
    }

    if (request.method === 'PUT') {
      if (!isAuthorized(request, env)) {
        return new Response('Unauthorized', { status: 401, headers: cors })
      }
      const contentType =
        request.headers.get('Content-Type') || 'application/octet-stream'
      await env.ELYNDRA_BUCKET.put(key, request.body, {
        httpMetadata: { contentType },
      })
      return new Response(JSON.stringify({ ok: true, key }), {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    if (request.method === 'DELETE') {
      if (!isAuthorized(request, env)) {
        return new Response('Unauthorized', { status: 401, headers: cors })
      }
      await env.ELYNDRA_BUCKET.delete(key)
      return new Response(JSON.stringify({ ok: true, key }), {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    return new Response('Method not allowed', { status: 405, headers: cors })
  },
}
