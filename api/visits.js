const { get, put, BlobPreconditionFailedError } = require('@vercel/blob');
const counterPath = 'visit-counter.json';
// Site sahibinin belirlediği başlangıç değeri; doğrulanmış geçmiş ziyaret sayısı değildir.
const minimumCount = 215;

async function readCounter() {
  const blob = await get(counterPath, { access: 'private', useCache: false });
  if (!blob) return { count: 0, recentVisits: [], etag: null };
  const { count, recentVisits } = await new Response(blob.stream).json();
  if (!Number.isSafeInteger(count) || count < 0 || !Array.isArray(recentVisits)) {
    throw new Error('Invalid visit counter');
  }
  return { count, recentVisits, etag: blob.blob.etag };
}

module.exports = async function visits(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  }

  const { visitId } = req.body || {};
  if (req.method === 'POST' && (typeof visitId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(visitId))) {
    return res.status(400).json({ error: 'invalid' });
  }

  try {
    if (req.method === 'GET') {
      const { count } = await readCounter();
      return res.status(200).json({ count: Math.max(count, minimumCount) });
    }

    const id = visitId.toLowerCase();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { count, recentVisits, etag } = await readCounter();
      if (recentVisits.includes(id)) return res.status(200).json({ count: Math.max(count, minimumCount) });

      const next = { count: Math.max(count, minimumCount) + 1, recentVisits: [...recentVisits.slice(-127), id] };
      const options = { access: 'private', contentType: 'application/json', allowOverwrite: Boolean(etag) };
      // Blob GET may return a weak ETag (W/"..."); conditional writes require
      // the corresponding strong object ETag. A mismatch still prevents writes.
      if (etag) options.ifMatch = etag.replace(/^W\//i, '');
      try {
        await put(counterPath, JSON.stringify(next), options);
        return res.status(200).json({ count: next.count });
      } catch (error) {
        // The initial write also needs a retry if another request created the file first.
        if (etag && !(error instanceof BlobPreconditionFailedError)) throw error;
      }
    }
  } catch (error) {
    console.error('Visit counter unavailable', { errorName: error?.name });
    return res.status(503).json({ error: 'unavailable' });
  }
  return res.status(503).json({ error: 'unavailable' });
};
