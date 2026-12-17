/* Shared public-page renderer for the TandZ CMS. CMS content is fetched from the backend; it is never cached in localStorage. */
(() => {
  'use strict';
  const API_BASE = 'https://backend-ten-mauve-26.vercel.app';
  const TEXT_SELECTOR = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,label,figcaption,[role="text"],.text-size-regular,.text-size-tiny,[class*="heading-style-"]';
  const EXCLUDED = 'script,style,noscript,svg,head,template';

  function currentPath() {
    const path = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
    return path || '/';
  }

  function sectionKey(path) {
    return 'page_' + Array.from(path).map(ch => ch.codePointAt(0).toString(16)).join('_');
  }

  function getTextElements(root) {
    return Array.from(root.querySelectorAll(TEXT_SELECTOR)).filter(el => {
      if (el.closest(EXCLUDED)) return false;
      return Boolean((el.textContent || '').trim());
    });
  }

  function getMediaElements(root) {
    return Array.from(root.querySelectorAll('img,video')).filter(el => !el.closest(EXCLUDED));
  }

  function applySnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    const textNodes = getTextElements(document);
    if (Array.isArray(snapshot.texts)) {
      snapshot.texts.forEach((value, index) => {
        if (typeof value === 'string' && textNodes[index]) textNodes[index].textContent = value;
      });
    }
    const mediaNodes = getMediaElements(document);
    if (Array.isArray(snapshot.media)) {
      snapshot.media.forEach((item, index) => {
        const node = mediaNodes[index];
        if (!node || !item || typeof item !== 'object') return;
        if (typeof item.src === 'string' && item.src) {
          if (node.tagName === 'VIDEO') {
            const source = node.querySelector('source');
            if (source) source.src = item.src;
            else node.src = item.src;
            node.load();
          } else {
            node.src = item.src;
            node.removeAttribute('srcset');
            node.removeAttribute('data-src');
          }
        }
        if (typeof item.alt === 'string' && node.tagName === 'IMG') node.alt = item.alt;
        if (typeof item.poster === 'string' && node.tagName === 'VIDEO') node.poster = item.poster;
      });
    }
  }

  async function loadPublishedContent() {
    const key = sectionKey(currentPath());
    try {
      const response = await fetch(`${API_BASE}/api/cms/content/${encodeURIComponent(key)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) return;
      const record = await response.json();
      if (record && record.is_published !== false) applySnapshot(record.data);
    } catch (error) {
      // Static defaults remain usable while the API is temporarily unreachable.
      console.warn('TandZ CMS content could not be loaded from the backend.', error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadPublishedContent, { once: true });
  } else {
    loadPublishedContent();
  }
})();
