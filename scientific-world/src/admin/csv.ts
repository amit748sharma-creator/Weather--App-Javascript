// Client-side CSV splitting so large imports stay within Cloudflare's free-plan limits.
export function parseCsvRows(text: string): { header: string; rows: string[] } {
  const src = text.replace(/^\uFEFF/, '');
  const records: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"') inQ = !inQ;
    if ((c === '\n') && !inQ) { if (cur.replace(/\r$/, '').trim()) records.push(cur.replace(/\r$/, '')); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) records.push(cur);
  return { header: records[0] ?? '', rows: records.slice(1) };
}

export function chunkCsv(header: string, rows: string[], size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += size) out.push([header, ...rows.slice(i, i + size)].join('\n'));
  return out;
}
