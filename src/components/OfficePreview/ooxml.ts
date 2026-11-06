import JSZip from 'jszip';

export const children = (node: Element | Document, name: string) =>
  Array.from(node.children).filter(child => child.localName === name);

export const descendants = (node: Element | Document, name: string) =>
  Array.from(node.getElementsByTagNameNS('*', name));

export const child = (node: Element | Document, name: string) =>
  children(node, name)[0];

export const text = (node: Element | Document | undefined, name: string) =>
  node ? descendants(node, name)[0]?.textContent || '' : '';

export function resolvePart(source: string, target: string) {
  const parts = target.startsWith('/') ? [] : source.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}

export function relativePart(source: string, target: string) {
  const from = source.split('/').slice(0, -1);
  const to = target.split('/');
  while (from.length && from[0] === to[0]) {
    from.shift();
    to.shift();
  }
  return [...from.map(() => '..'), ...to].join('/');
}

export const relsPath = (part: string) =>
  part.replace(/([^/]+)$/, '_rels/$1.rels');

export async function readXml(zip: JSZip, path: string) {
  const entry = zip.file(path);
  if (!entry) return undefined;
  const xml = new DOMParser().parseFromString(
    await entry.async('string'),
    'application/xml'
  );
  if (descendants(xml, 'parsererror').length) throw new Error('Invalid XML');
  return xml;
}

export async function relationships(zip: JSZip, source: string) {
  const xml = await readXml(zip, relsPath(source));
  const result = new Map<string, { path: string; type: string }>();
  if (xml)
    for (const entry of descendants(xml, 'Relationship')) {
      if (entry.getAttribute('TargetMode') === 'External') continue;
      result.set(entry.getAttribute('Id') || '', {
        path: resolvePart(source, entry.getAttribute('Target') || ''),
        type: entry.getAttribute('Type')?.split('/').pop() || ''
      });
    }
  return result;
}

export const relationshipId = (node: Element) =>
  node.getAttributeNS(
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'id'
  ) || '';
