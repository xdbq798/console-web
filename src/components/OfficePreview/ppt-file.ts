import JSZip from 'jszip';
import { descendants, readXml, relativePart, resolvePart } from './ooxml';

// OOXML 允许任意内部资源路径；pptx-preview 只在 ppt/media、ppt/charts 查找。
// 仅规范化预览副本及其关系，下载仍使用原始文件。
export async function preparePpt(data: ArrayBuffer) {
  const zip = await JSZip.loadAsync(data);
  const moves = new Map<string, string>();
  const occupied = new Set(Object.keys(zip.files));
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const canonical = entry.name.replace(
      /^ppt\/slides\/(media|charts|embeddings)\//,
      'ppt/$1/'
    );
    if (canonical === entry.name) continue;
    let target = canonical;
    let suffix = 1;
    while (occupied.has(target))
      target = canonical.replace(/(\.[^/.]+)$/, `-${suffix++}$1`);
    occupied.add(target);
    moves.set(entry.name, target);
  }
  if (!moves.size) return data;

  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !entry.name.endsWith('.rels')) continue;
    const source = entry.name.replace(/_rels\/([^/]+)\.rels$/, '$1');
    const nextSource = moves.get(source) || source;
    const xml = await readXml(zip, entry.name);
    if (!xml) continue;
    for (const rel of descendants(xml, 'Relationship')) {
      if (rel.getAttribute('TargetMode') === 'External') continue;
      const part = resolvePart(source, rel.getAttribute('Target') || '');
      rel.setAttribute(
        'Target',
        relativePart(nextSource, moves.get(part) || part)
      );
    }
    zip.file(entry.name, new XMLSerializer().serializeToString(xml));
    // 移动图表时，其关系文件也随所属部件移动。
    if (nextSource !== source)
      moves.set(entry.name, nextSource.replace(/([^/]+)$/, '_rels/$1.rels'));
  }
  const types = await readXml(zip, '[Content_Types].xml');
  if (types) {
    for (const entry of descendants(types, 'Override')) {
      const part = entry.getAttribute('PartName')?.replace(/^\//, '') || '';
      if (moves.has(part))
        entry.setAttribute('PartName', `/${moves.get(part)}`);
    }
    zip.file(
      '[Content_Types].xml',
      new XMLSerializer().serializeToString(types)
    );
  }
  for (const [source, target] of moves) {
    const entry = zip.file(source);
    if (!entry) continue;
    zip.file(target, await entry.async('uint8array'));
    zip.remove(source);
  }
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}
