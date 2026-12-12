// Render existing catalog and saved-cart image links through the private image service.
(() => {
  'use strict';
  const gateway = 'https://img88.jiwusales.workers.dev';
  const revision = /^[\da-f]{40}$/i;
  const refreshEnabled = document.currentScript?.hasAttribute('data-refresh');
  let versions = {}, head = '', pending, lastRefresh = 0;

  function protectedImage(value) {
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return '';
    let url;
    try { url = new URL(value); } catch { return ''; }
    if (url.username || url.password || url.port) return '';

    let path, ref;
    if (url.origin === gateway && url.pathname.startsWith('/media/')) {
      path = url.pathname.slice(7);
      ref = url.searchParams.get('ref');
    } else if (url.hostname === 'jiwusales.github.io' && url.pathname.startsWith('/imgh/')) {
      path = url.pathname.slice(6);
    } else {
      const match = url.hostname === 'raw.githubusercontent.com'
        ? url.pathname.match(/^\/jiwusales\/imgh\/(?:refs\/heads\/)?(main|[\da-f]{40})\/(.+)$/i)
        : ['cdn.jsdelivr.net','fastly.jsdelivr.net','testingcf.jsdelivr.net','gcore.jsdelivr.net'].includes(url.hostname)
          ? url.pathname.match(/^\/gh\/jiwusales\/imgh(?:@(main|[\da-f]{40}))?\/(.+)$/i)
          : url.hostname === 'github.com' && url.pathname.match(/^\/jiwusales\/imgh\/(?:raw|blob)\/(?:refs\/heads\/)?(main|[\da-f]{40})\/(.+)$/i);
      if (!match) return '';
      [,ref,path] = match;
    }
    if (!/^(?:images|images_1350)\/.+\.(?:png|jpe?g|gif|webp|avif|ico)$/i.test(path)) return '';
    let key;
    try { key = decodeURIComponent(path); } catch { return ''; }
    const result = new URL('/media/'+path,gateway);
    const sha = versions[key] || url.searchParams.get('v');
    if (versions[key] && head) ref = head;
    if (ref && revision.test(ref)) result.searchParams.set('ref',ref);
    if (sha) result.searchParams.set('v',sha);
    return result.href;
  }

  window.jiwuProtectedImage = protectedImage;
  window.jiwuImageURL = value => protectedImage(value) || value;

  // Apply edited blob revisions to images already visible in the open page.
  async function refresh(force = false) {
    if (pending) return pending;
    if (!force && Date.now() - lastRefresh < 5000) return;
    pending = (async () => {
      const response = await fetch(gateway+'/versions',{cache:'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (!data.versions || typeof data.versions !== 'object') return;
      const changed = JSON.stringify(data.versions) !== JSON.stringify(versions);
      versions = data.versions;
      head = revision.test(data.revision || '') ? data.revision : '';
      lastRefresh = Date.now();
      if (changed) {
        for (const image of document.images) {
          const source = image.getAttribute('src'), next = protectedImage(source);
          if (next && next !== source) image.src = next;
        }
        window.dispatchEvent(new Event('jiwu-images-updated'));
      }
    })().catch(() => {}).finally(() => { pending = undefined; });
    return pending;
  }
  window.jiwuRefreshImages = refresh;
  if (refreshEnabled) {
    window.addEventListener('pageshow', () => refresh(true));
    window.addEventListener('focus', () => refresh(true));
    window.addEventListener('storage', e => { if (e.key === 'jiwu_image_updated' && e.newValue) refresh(true); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    setInterval(() => { if (!document.hidden && document.getElementById('launchPaper')) refresh(); },15000);
    refresh(true);
  }
})();
