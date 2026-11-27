// A received email is untrusted: anyone can write to the mailbox. Before the admin shows it:
//   - sanitize-html keeps layout tags and inline styles but drops scripts, forms, iframes, event
//     handlers and javascript: links (the admin also renders it in a sandboxed iframe with no scripts);
//   - remote images are hidden until Areli taps "Display images below" (they can be tracking
//     pixels), like Gmail used to; embedded (cid:) images come as data: URIs and always show;
//   - every link opens in a new tab.
import sanitizeHtml from 'sanitize-html';

const REMOTE = /^(https?:)?\/\//i;

const BASE = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    'img', 'style', 'center', 'font', 'span', 'div', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    'colgroup', 'col', 'caption', 'hr', 'br', 'u', 's', 'small', 'big', 'sup', 'sub',
  ],
  allowedAttributes: {
    '*': ['style', 'align', 'valign', 'width', 'height', 'bgcolor', 'color', 'dir', 'title', 'colspan', 'rowspan', 'border', 'cellpadding', 'cellspacing'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height', 'data-blocked-src'],
    font: ['face', 'size', 'color'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel', 'data'],
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowVulnerableTags: true, // <style> is needed for real-world emails; it can't run code
  nonTextTags: ['script', 'textarea', 'option', 'noscript', 'title', 'head'],
};

/**
 * @returns { html, blockedImages } — `blockedImages` says whether the "Display images" bar applies.
 */
export function safeEmailHtml(html, { showImages = false } = {}) {
  let blockedImages = false;
  const blockCss = (css) =>
    showImages
      ? css
      : css.replace(/url\(\s*(['"]?)(https?:)?\/\/[^)]*\)/gi, () => {
          blockedImages = true;
          return 'none';
        });

  const clean = sanitizeHtml(html, {
    ...BASE,
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } }),
      img: (tagName, attribs) => {
        if (!showImages && REMOTE.test(attribs.src ?? '')) {
          blockedImages = true;
          const { src, ...rest } = attribs;
          return { tagName, attribs: { ...rest, 'data-blocked-src': '' } };
        }
        return { tagName, attribs };
      },
      '*': (tagName, attribs) => (attribs.style ? { tagName, attribs: { ...attribs, style: blockCss(attribs.style) } } : { tagName, attribs }),
    },
    textFilter: (text, tagName) => (tagName === 'style' ? blockCss(text) : text),
  });
  return { html: clean, blockedImages };
}
