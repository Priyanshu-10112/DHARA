// KMZ uses a ZIP central directory. Read the primary KML without extracting paths.
const MAX_BYTES = 8 * 1024 * 1024;
async function kmzDocument(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557) && view.getUint32(end,true) !== 0x06054b50) end--;
  if (end < 0 || view.getUint32(end,true) !== 0x06054b50) throw Error('Invalid KMZ directory.');
  let pos = view.getUint32(end+16,true);
  const entries = [];
  for (let i=0; i<view.getUint16(end+10,true); i++) {
    if (view.getUint32(pos,true) !== 0x02014b50) throw Error('Invalid KMZ entry.');
    const nameLength = view.getUint16(pos+28,true);
    const name = new TextDecoder().decode(bytes.subarray(pos+46,pos+46+nameLength));
    if (/\.kml$/i.test(name)) entries.push({ name, flags:view.getUint16(pos+8,true), method:view.getUint16(pos+10,true),
      length:view.getUint32(pos+20,true), size:view.getUint32(pos+24,true), offset:view.getUint32(pos+42,true) });
    pos += 46 + nameLength + view.getUint16(pos+30,true) + view.getUint16(pos+32,true);
  }
  const entry = entries.find(e => /(^|\/)doc\.kml$/i.test(e.name)) || entries[0];
  if (!entry || entry.flags & 1 || entry.size > MAX_BYTES || ![0,8].includes(entry.method)) throw Error('Unsupported or missing KML document.');
  const p = entry.offset;
  if (view.getUint32(p,true) !== 0x04034b50) throw Error('Invalid KML entry.');
  const start = p+30+view.getUint16(p+26,true)+view.getUint16(p+28,true);
  let stream = file.slice(start,start+entry.length).stream();
  if (entry.method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES || total > entry.size) { await reader.cancel(); throw Error('KML is too large.'); }
    chunks.push(value);
  }
  if (total !== entry.size) throw Error('Incomplete KML document.');
  return new Blob(chunks).text();
}
export async function readAlignment(file) {
  if (file.size > MAX_BYTES || !/\.km[lz]$/i.test(file.name)) throw Error('Select a KML or KMZ up to 8 MB.');
  const xml = new DOMParser().parseFromString(/\.kmz$/i.test(file.name) ? await kmzDocument(file) : await file.text(), 'application/xml');
  if (xml.querySelector('parsererror')) throw Error('The KML document could not be read.');
  const lines = [...xml.getElementsByTagNameNS('*','coordinates')].filter(n => ['LineString','LinearRing'].includes(n.parentElement?.localName)).map(n => {
    const points = n.textContent.trim().split(/\s+/).map(tuple => {
      const parts = tuple.split(',');
      const [lng,lat] = parts.map(Number);
      if (!parts[0]?.trim() || !parts[1]?.trim() || !Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng)>180 || Math.abs(lat)>90) throw Error('Invalid alignment coordinates.');
      return [lng,lat];
    });
    if (points.length < 2) throw Error('An alignment needs at least two points.');
    return points;
  });
  if (!lines.length) throw Error('No route or parcel boundary found in this KML.');
  return { type:'Feature', properties:{}, geometry:lines.length===1 ? {type:'LineString',coordinates:lines[0]} : {type:'MultiLineString',coordinates:lines} };
}
