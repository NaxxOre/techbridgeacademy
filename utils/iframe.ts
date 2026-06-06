// utils/iframe.ts
export function extractIframe(html: string) {
  const m = html.match(/<iframe[\s\S]*?<\/iframe>/i);
  return m?.[0] ?? '';
}

export function normalizeIframe(iframeHtml: string) {
  const cleaned = iframeHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\s*(style|width|height)="[^"]*"/gi, ''); // strip inline size

  // ensure allowfullscreen, frameborder=0
  let tag = cleaned;
  if (!/allowfullscreen/i.test(tag)) tag = tag.replace('<iframe', '<iframe allowfullscreen');
  tag = tag.replace(/<iframe/i, '<iframe frameborder="0"');

  // responsive 16:9 container
  return `
<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;max-width:100%;">
  ${tag.replace('<iframe', '<iframe style="position:absolute;top:0;left:0;width:100%;height:100%;"')}
</div>`.trim();
}
