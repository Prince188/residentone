/**
 * @fileoverview Client-side HTML receipt printing helper.
 * Fetches and base64-inlines remote `<img>` sources before opening a new print
 * window, then waits for images to finish decoding so logos and QR codes appear
 * reliably in the browser's print/Save-as-PDF preview.
 */

/**
 * Inlines all HTTP/HTTPS images in the given HTML string as base64 data URIs.
 * This guarantees the browser prints images even if cross-origin or on first load.
 * Images that fail to fetch (e.g., missing CORS headers) are left as original URLs.
 */
async function inlineImages(html) {
  // Deduplicate matched HTTP(S) image URLs so each remote asset is fetched once.
  const urls = [
    ...new Set(
      [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)]
        .map((m) => m[1])
        .filter((u) => /^https?:\/\//i.test(u))
    ),
  ];
  if (!urls.length) return html;
  let out = html;
  for (const url of urls) {
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'force-cache' });
      if (!res.ok) continue;
      const blob = await res.blob();
      const dataUri = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      // Replace every occurrence of the URL with its data URI string.
      out = out.split(url).join(dataUri);
    } catch (e) {
      console.warn('[pdfHelper] failed to inline image', url, e);
    }
  }
  return out;
}

/**
 * Ensures images in the print window are fully loaded and decoded before triggering window.print().
 * Polls briefly for newly written DOM images, then caps total wait time at 3 seconds so printing
 * never hangs indefinitely on slow or broken assets.
 */
async function waitForImagesAndPrint(win) {
  try {
    // Allow initial DOM layout/parse after document.write() + document.close().
    await new Promise((r) => setTimeout(r, 200));
    let imgs = win.document.images;
    for (let i = 0; i < 5 && (!imgs || imgs.length === 0); i++) {
      await new Promise((r) => setTimeout(r, 80));
      imgs = win.document.images;
    }
    if (!imgs || imgs.length === 0) {
      win.focus();
      win.print();
      return;
    }
    // Race image decoding against a 3s timeout so a stalled image cannot block printing.
    await Promise.race([
      Promise.all(
        Array.from(imgs).map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise((resolve) => {
            const done = () => {
              if (img.decode) img.decode().then(resolve).catch(resolve);
              else resolve();
            };
            img.onload = done;
            img.onerror = done;
            if (img.complete) done();
          });
        })
      ),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
    win.focus();
    // Short settle delay before opening the native print dialog.
    await new Promise((r) => setTimeout(r, 150));
    win.print();
  } catch {
    // Fallback: still attempt to print even if image checks fail unexpectedly.
    try {
      win.focus();
      win.print();
    } catch {}
  }
}

/**
 * Downloads / prints a receipt by opening a print window with inlined base64 images.
 * Silently no-ops if popups are blocked (`window.open` returns null).
 * @param {string} html - Complete HTML document markup for the receipt.
 */
export async function printReceiptHtml(html) {
  try {
    const inlined = await inlineImages(html);
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(inlined);
      win.document.close();
      await waitForImagesAndPrint(win);
    }
  } catch (e) {
    console.error('[pdfHelper] printReceiptHtml error:', e);
  }
}
