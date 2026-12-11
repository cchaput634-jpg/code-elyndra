// Cloudflare Worker bridging the Elyndra frontend with:
//   1. R2 bucket (ELYNDRA_BUCKET) for PDF / image file storage
//   2. D1 database (ELYNDRA_DB) for Post-it notes
//
// Free tier: 100,000 req/day + 10 GB R2 + unlimited egress + 5 GB D1 (5M reads/day).
//
// Bindings expected in Cloudflare (wrangler.toml or Dashboard -> Settings -> Bindings):
//   - R2 bucket binding named:   ELYNDRA_BUCKET
//   - D1 database binding named: ELYNDRA_DB
//   - Optional secret/var:       UPLOAD_TOKEN (protects write/delete via X-Upload-Token)
//   - Optional var:              ALLOWED_ORIGIN (defaults to "*")

function corsHeaders(request, env) {
  const origin = env.ALLOWED_ORIGIN || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Upload-Token',
    'Access-Control-Max-Age': '86400',
  }
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

function isAuthorized(request, env) {
  if (!env.UPLOAD_TOKEN) return true
  return request.headers.get('X-Upload-Token') === env.UPLOAD_TOKEN
}

function extractKey(url) {
  const prefix = '/files/'
  if (!url.pathname.startsWith(prefix)) return null
  const raw = decodeURIComponent(url.pathname.slice(prefix.length))
  if (!raw || raw.includes('..') || raw.startsWith('/')) return null
  return raw
}

function mapNoteRow(r) {
  return {
    id: r.id,
    title: r.title || '',
    content: r.content || '',
    color: r.color || 'yellow',
    x: Number(r.x ?? 100),
    y: Number(r.y ?? 100),
    w: Number(r.w ?? 220),
    h: Number(r.h ?? 200),
    rotation: Number(r.rotation ?? 0),
    createdAt: Number(r.created_at ?? Date.now()),
    updatedAt: Number(r.updated_at ?? Date.now()),
  }
}

async function handleNotes(request, env, url, cors) {
  if (!env.ELYNDRA_DB) {
    return json({ error: 'D1 binding ELYNDRA_DB not configured' }, 501, cors)
  }

  const parts = url.pathname.split('/').filter(Boolean) // ['notes'] or ['notes', id]
  const noteId = parts[1] ? decodeURIComponent(parts[1]) : null

  if (request.method === 'GET' && !noteId) {
    const { results } = await env.ELYNDRA_DB.prepare(
      'SELECT * FROM notes ORDER BY created_at ASC',
    ).all()
    return json({ notes: (results || []).map(mapNoteRow) }, 200, cors)
  }

  if (!isAuthorized(request, env)) {
    return new Response('Unauthorized', { status: 401, headers: cors })
  }

  if (request.method === 'POST' && !noteId) {
    const body = await request.json()
    const now = Date.now()
    const note = {
      id: String(body.id || crypto.randomUUID().slice(0, 8)),
      title: String(body.title || ''),
      content: String(body.content || ''),
      color: String(body.color || 'yellow'),
      x: Math.round(Number(body.x ?? 100)),
      y: Math.round(Number(body.y ?? 100)),
      w: Math.round(Number(body.w ?? 220)),
      h: Math.round(Number(body.h ?? 200)),
      rotation: Number(body.rotation ?? 0),
      createdAt: Number(body.createdAt ?? now),
      updatedAt: now,
    }
    await env.ELYNDRA_DB.prepare(
      `INSERT INTO notes (id, title, content, color, x, y, w, h, rotation, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        note.id,
        note.title,
        note.content,
        note.color,
        note.x,
        note.y,
        note.w,
        note.h,
        note.rotation,
        note.createdAt,
        note.updatedAt,
      )
      .run()
    return json({ note }, 201, cors)
  }

  if (request.method === 'PATCH' && noteId) {
    const patch = await request.json()
    const allowed = {
      title: 'title',
      content: 'content',
      color: 'color',
      x: 'x',
      y: 'y',
      w: 'w',
      h: 'h',
      rotation: 'rotation',
    }
    const sets = []
    const binds = []
    for (const [k, col] of Object.entries(allowed)) {
      if (patch[k] !== undefined) {
        sets.push(`${col} = ?`)
        binds.push(patch[k])
      }
    }
    if (sets.length === 0) return json({ ok: true }, 200, cors)
    sets.push('updated_at = ?')
    binds.push(Date.now(), noteId)
    await env.ELYNDRA_DB.prepare(
      `UPDATE notes SET ${sets.join(', ')} WHERE id = ?`,
    )
      .bind(...binds)
      .run()
    return json({ ok: true }, 200, cors)
  }

  if (request.method === 'DELETE' && noteId) {
    await env.ELYNDRA_DB.prepare('DELETE FROM notes WHERE id = ?').bind(noteId).run()
    return json({ ok: true }, 200, cors)
  }

  return new Response('Method not allowed', { status: 405, headers: cors })
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors })
    }

    const url = new URL(request.url)

    if (url.pathname === '/health') {
      return json(
        { ok: true, r2: Boolean(env.ELYNDRA_BUCKET), d1: Boolean(env.ELYNDRA_DB) },
        200,
        cors,
      )
    }

    if (url.pathname === '/notes' || url.pathname.startsWith('/notes/')) {
      return handleNotes(request, env, url, cors)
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
      return json({ ok: true, key }, 200, cors)
    }

    if (request.method === 'DELETE') {
      if (!isAuthorized(request, env)) {
        return new Response('Unauthorized', { status: 401, headers: cors })
      }
      await env.ELYNDRA_BUCKET.delete(key)
      return json({ ok: true, key }, 200, cors)
    }

    return new Response('Method not allowed', { status: 405, headers: cors })
  },
}
