'use strict';

const AuraDocuments = (() => {
  const { cleanHtml, escape, slideLimit } = Aura;
  const libraryPath = 'vendor/pdfjs/';
  const fileLimits = { markdown: 2 * 1024 * 1024, pdf: 100 * 1024 * 1024 };
  const pendingScripts = new Map();
  let pdfScripts;

  function loadScript(path) {
    if (pendingScripts.has(path)) return pendingScripts.get(path);
    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = path;
      script.onload = resolve;
      script.onerror = () => {
        pendingScripts.delete(path);
        script.remove();
        reject(new Error('The PDF import files could not be loaded.'));
      };
      document.head.append(script);
    });
    pendingScripts.set(path, pending);
    return pending;
  }

  function loadPdf() {
    if (!pdfScripts) {
      const files = [libraryPath + 'pdf.js', libraryPath + 'pdf-assets.js'];
      if (location.protocol === 'file:') files.push(libraryPath + 'pdf.worker.js');
      pdfScripts = Promise.all(files.map(loadScript)).then(() => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(libraryPath + 'pdf.worker.js', document.baseURI).href;
        return pdfjsLib;
      }).catch(error => { pdfScripts = undefined; throw error; });
    }
    return pdfScripts;
  }

  class PdfResources {
    async fetch({ kind, filename }) {
      const key = kind + '/' + filename;
      if (!Object.hasOwn(auraPdfAssets, key)) throw new Error('The PDF resource is unavailable.');
      return Uint8Array.from(atob(auraPdfAssets[key]), char => char.charCodeAt(0));
    }
  }

  async function openPdf(file, signal) {
    const pdf = await loadPdf();
    const data = new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    const task = pdf.getDocument({
      data, BinaryDataFactory: PdfResources, cMapUrl: './cmaps/', standardFontDataUrl: './standard_fonts/',
      wasmUrl: './wasm/', useWorkerFetch: false, disableWorkerRendering: true, canvasMaxAreaInBytes: 64 * 1024 * 1024,
    });
    signal.addEventListener('abort', () => { task.destroy().catch(() => {}); }, { once: true });
    try {
      return await task.promise;
    } catch (error) {
      if (signal.aborted) throw error;
      await task.destroy().catch(() => {});
      if (error.name === 'PasswordException') throw new Error('This PDF is password protected. Choose an unlocked copy.');
      throw new Error('This PDF could not be opened. Check that it opens in a PDF viewer.');
    }
  }

  function readPageRange(value, total) {
    if (!value.trim()) {
      if (total > slideLimit) throw new Error('Choose up to ' + slideLimit + ' pages at a time.');
      return Array.from({ length: total }, (_, index) => index + 1);
    }
    const chosen = new Set();
    for (const part of value.split(/[,\u060c]/)) {
      const match = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(part);
      if (!match) throw new Error('Use page numbers or ranges such as 1–4, 8.');
      const start = Number(match[1]);
      const end = Number(match[2] ?? match[1]);
      if (start < 1 || end < start || end > total) throw new Error('Choose pages between 1 and ' + total + '.');
      for (let page = start; page <= end; page++) {
        chosen.add(page);
        if (chosen.size > slideLimit) throw new Error('Choose up to ' + slideLimit + ' pages at a time.');
      }
    }
    return [...chosen].sort((first, second) => first - second);
  }

  function rowsFor(ratio) {
    return Math.max(5, Math.min(23, Math.round(18 / ratio)));
  }

  function textRows(text, width = 74) {
    return Math.max(1, Math.ceil(text.trim().length / width));
  }

  function paragraphPieces(node, cap) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const locations = [];
    let length = 0;
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      locations.push({ text, start: length });
      length += text.length;
    }
    const words = node.textContent.match(/\S+\s*/g) ?? [];
    if (!words.length || length < cap) return [node];
    const offset = length - node.textContent.trimStart().length;
    const pieces = [];
    let start = offset;
    let end = start;
    const emit = () => {
      const range = node.ownerDocument.createRange();
      const first = locations.findLast(entry => entry.start <= start);
      const last = locations.findLast(entry => entry.start < end);
      range.setStart(first.text, start - first.start);
      range.setEnd(last.text, end - last.start);
      const paragraph = node.cloneNode(false);
      const fragment = range.cloneContents();
      const common = range.commonAncestorContainer;
      let wrapper = common.nodeType === Node.TEXT_NODE ? common.parentElement : common;
      let content = fragment;
      while (wrapper && wrapper !== node) {
        const tag = wrapper.cloneNode(false);
        tag.append(content);
        content = tag;
        wrapper = wrapper.parentElement;
      }
      paragraph.append(content);
      pieces.push(paragraph);
      start = end;
    };
    for (const word of words) {
      if (end > start && end - start + word.length > cap) emit();
      end += word.length;
    }
    if (end > start) emit();
    return pieces;
  }

  function chunkHtml(html, ratio) {
    const limit = rowsFor(ratio);
    const source = document.createElement('template');
    source.innerHTML = cleanHtml(html);
    const blocks = [];
    for (const node of source.content.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!node.textContent.trim()) continue;
        const paragraph = document.createElement('p');
        paragraph.textContent = node.textContent;
        blocks.push(...paragraphPieces(paragraph, (limit - 2) * 72));
      } else if (node.matches('ol,ul') && node.children.length > limit - 2) {
        const items = [...node.children];
        const size = Math.max(2, limit - 3);
        for (let index = 0; index < items.length; index += size) {
          const list = node.cloneNode(false);
          if (node.tagName === 'OL' && index) list.setAttribute('start', String(Number(node.getAttribute('start') ?? 1) + index));
          list.append(...items.slice(index, index + size).map(item => item.cloneNode(true)));
          blocks.push(list);
        }
      } else if (node.matches('pre') && node.textContent.split('\n').length > limit) {
        const lines = node.textContent.replace(/\n$/, '').split('\n');
        const size = Math.max(2, limit - 2);
        for (let index = 0; index < lines.length; index += size) {
          const pre = document.createElement('pre');
          const code = document.createElement('code');
          code.textContent = lines.slice(index, index + size).join('\n');
          pre.append(code);
          blocks.push(pre);
        }
      } else if (node.matches('table') && node.rows.length > limit - 2) {
        const rows = [...node.tBodies].flatMap(body => [...body.rows]);
        const size = Math.max(2, limit - 4);
        for (let index = 0; index < rows.length; index += size) {
          const table = document.createElement('table');
          if (node.tHead) table.append(node.tHead.cloneNode(true));
          table.createTBody().append(...rows.slice(index, index + size).map(row => row.cloneNode(true)));
          blocks.push(table);
        }
      } else if (node.matches('p') && !node.querySelector('img,br')) {
        blocks.push(...paragraphPieces(node, (limit - 2) * 72));
      } else {
        blocks.push(node);
      }
    }

    const chunks = [];
    let group = [];
    let used = 0;
    for (const node of blocks) {
      let cost = textRows(node.textContent) + 1;
      if (node.matches('ol,ul')) cost = [...node.children].reduce((sum, item) => sum + textRows(item.textContent, 65), 1);
      if (node.matches('table')) cost = node.rows.length + 1;
      if (node.matches('pre')) cost = node.textContent.split('\n').reduce((sum, row) => sum + textRows(row, 70), 1);
      if (node.querySelector('img') || node.matches('img')) cost += 6;
      if (group.length && used + cost > limit) { chunks.push(group.join('\n')); group = []; used = 0; }
      group.push(node.outerHTML);
      used += cost;
    }
    if (group.length) chunks.push(group.join('\n'));
    return chunks.length ? chunks : [''];
  }

  function importMarkdown(source, { name, ratio, headingLevel }) {
    const content = source.replace(/^\uFEFF/, '').replace(/^---[ \t]*\r?\n(?=[\w-]+[ \t]*:)[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '');
    if (!content.trim()) throw new Error('This Markdown file is empty.');
    const tokens = marked.lexer(content);
    const headings = tokens.filter(token => token.type === 'heading');
    const topCount = headings.filter(token => token.depth === 1).length;
    const firstDepth = headings.length ? headings.reduce((depth, token) => Math.min(depth, token.depth), 6) : 1;
    const splitDepth = Number(headingLevel) || (topCount === 1 && headings.some(token => token.depth === 2) ? 2 : firstDepth);
    const sections = [];
    let title = '';
    let body = [];
    function finish() {
      if (title || body.some(token => token.type !== 'space')) sections.push({ title, body });
      title = '';
      body = [];
    }
    for (const token of tokens) {
      if (token.type === 'heading' && token.depth <= splitDepth) {
        finish();
        const heading = document.createElement('template');
        heading.innerHTML = cleanHtml(marked.Parser.parseInline(token.tokens));
        title = heading.content.textContent.trim();
      } else if (token.type === 'hr') {
        finish();
      } else {
        body.push(token);
      }
    }
    finish();
    const slides = [];
    for (const section of sections) {
      const title = section.title || (slides.length === 0 ? name : 'Section ' + (slides.length + 1));
      const html = marked.Parser.parse(section.body);
      const pieces = chunkHtml((title.length > 280 ? '<p>' + escape(title) + '</p>' : '') + html, ratio);
      pieces.forEach((body, index) => slides.push({
        layout: 'document', title: (title.slice(0, 270) + (index ? ' · continued' : '')), body,
      }));
      if (slides.length > slideLimit) throw new Error('This document creates more than ' + slideLimit + ' slides. Import it in sections.');
    }
    if (!slides.length) throw new Error('No slide content was found in this Markdown file.');
    return { slides };
  }

  async function pageRaster(page, signal) {
    signal.throwIfAborted();
    const original = page.getViewport({ scale: 1 });
    const scale = 1680 / Math.max(original.width, original.height);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const rendering = page.render({ canvas, viewport, background: '#fff' });
    const stop = () => rendering.cancel();
    signal.addEventListener('abort', stop, { once: true });
    try {
      await rendering.promise;
      signal.throwIfAborted();
      return canvas.toDataURL('image/webp', .88);
    } finally {
      signal.removeEventListener('abort', stop);
      canvas.width = canvas.height = 1;
    }
  }

  function pageLines(items) {
    const lines = [];
    let line = '';
    let previous;
    for (const item of items) {
      if (typeof item.str !== 'string') continue;
      if (previous) {
        const old = previous.transform;
        const point = item.transform;
        const vertical = Math.abs(old[1]) > Math.abs(old[0]);
        const baseline = vertical ? 4 : 5;
        const extent = vertical ? 5 : 4;
        if (Math.abs(point[baseline] - old[baseline]) > Math.max(2, previous.height * .48)) {
          if (line.trim()) lines.push(line.trim());
          line = '';
        } else if (line && !/\s$/.test(line) && !/^\s/.test(item.str) &&
          (Math.abs(point[extent] - old[extent]) - previous.width > Math.max(1, previous.height * .1))) {
          line += ' ';
        }
      }
      line += item.str;
      if (item.hasEOL) {
        if (line.trim()) lines.push(line.trim());
        line = '';
        previous = undefined;
      } else {
        previous = item;
      }
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }

  function textPageSlides(lines, number, ratio) {
    let title = 'PDF page ' + number;
    if (lines.length > 1 && lines[0].length <= 105) title = lines.shift();
    const out = [];
    const limit = rowsFor(ratio);
    let group = [];
    let used = 0;
    function emit() {
      out.push({ layout: 'document', title: title + (out.length ? ' · continued' : ''), label: 'PDF PAGE ' + number,
        body: group.length ? '<p>' + group.map(escape).join('<br>') + '</p>' : '' });
      group = [];
      used = 0;
    }
    for (const line of lines) {
      const units = line.match(/\S+(?:\s+|$)/g) ?? [];
      let part = '';
      for (const word of units) {
        if (part && part.length + word.length > 90) { group.push(part.trim()); used += textRows(part); part = ''; }
        part += word;
        if (used >= limit - 1) emit();
      }
      if (part) {
        if (used && used + textRows(part) >= limit) emit();
        group.push(part.trim());
        used += textRows(part);
      }
    }
    if (group.length || !out.length) emit();
    return out;
  }

  async function convertPdf(pdf, { mode, pages, ratio, signal, onProgress }) {
    const slides = [];
    let imageFallbacks = 0;
    let paperSize;
    for (const [index, number] of pages.entries()) {
      onProgress(index + 1, pages.length);
      signal.throwIfAborted();
      const page = await pdf.getPage(number);
      try {
        if (!paperSize) {
          const { width, height } = page.getViewport({ scale: 1 });
          const scale = 1600 / Math.max(width, height);
          paperSize = { width: Math.max(160, Math.round(width * scale)), height: Math.max(160, Math.round(height * scale)) };
        }
        const lines = mode === 'text' ? pageLines((await page.getTextContent()).items) : [];
        if (lines.length) slides.push(...textPageSlides(lines, number, ratio));
        else {
          slides.push({ layout: 'page', title: 'PDF page ' + number, pageImage: await pageRaster(page, signal) });
          if (mode === 'text') imageFallbacks++;
        }
        if (slides.length > slideLimit) throw new Error('These pages create more than ' + slideLimit + ' slides. Choose a smaller page range.');
      } finally {
        page.cleanup();
      }
    }
    return { slides, paperSize: mode === 'image' ? paperSize : undefined, imageFallbacks };
  }

  return { fileLimits, openPdf, readPageRange, importMarkdown, convertPdf };
})();
