'use strict';

function createBodyEditor(dialog, { renderPreview, onApply }) {
  const find = selector => dialog.querySelector(selector);
  const rich = find('#body-rich');
  const source = find('#body-source');
  const visualPane = find('#body-visual-pane');
  const sourcePane = find('#body-source-pane');
  const preview = find('#body-preview');
  const status = find('#body-status');
  const apply = find('[data-write=apply]');
  const discardPrompt = find('#body-discard');
  const tools = find('#body-tools');
  const linkForm = find('#body-link');
  const linkUrl = find('#body-link-url');
  const linkButton = find('[data-format=link]');
  const snippets = {
    heading: '<h2>Section heading</h2>\n', text: '<p>Your text here.</p>\n',
    list: '<ul>\n  <li>List item</li>\n</ul>\n', quote: '<blockquote>Quoted text.</blockquote>\n',
    code: '<pre><code>Code goes here</code></pre>\n', rule: '<hr>\n',
  };
  const editor = new Squire(rich, {
    blockTag: 'P',
    undo: { documentSizeThreshold: 200_000, undoLimit: 20 },
    addLinks: false,
    tagAttributes: { a: { target: '_blank', rel: 'noopener noreferrer' } },
    sanitizeToDOMFragment: Aura.cleanEditorFragment,
  });
  let state;
  let linkRange;
  let visualOriginal = '';
  let visualBaseline = '';
  let visualSnapshot = '';
  let previewFrame;

  function selectionNode() {
    const { startContainer } = editor.getSelection();
    return startContainer instanceof Element ? startContainer : startContainer.parentElement;
  }

  function currentFormats() {
    const node = selectionNode();
    return {
      heading: Boolean(node?.closest('h2,h3,h4')),
      bold: editor.hasFormat('B') || editor.hasFormat('STRONG'),
      italic: editor.hasFormat('I') || editor.hasFormat('EM'),
      underline: editor.hasFormat('U'),
      bullets: node?.closest('ul,ol')?.tagName === 'UL',
      numbered: node?.closest('ul,ol')?.tagName === 'OL',
      quote: Boolean(node?.closest('blockquote')),
      code: editor.hasFormat('CODE') || Boolean(node?.closest('pre')),
    };
  }

  function renderTools() {
    if (!state || state.mode !== 'visual') return;
    for (const [format, enabled] of Object.entries(currentFormats())) {
      find('[data-format=' + format + ']').setAttribute('aria-pressed', enabled);
    }
  }

  function renderDraft() {
    if (!state) return;
    const dirty = state.body !== state.original;
    const fits = state.body.length <= 8_000_000;
    rich.dataset.empty = !rich.textContent.replace(/\u200B/g, '').trim() && !rich.querySelector('img,hr,table');
    status.textContent = !fits ? 'The slide body is too large.' : dirty ? 'Unsaved changes' : '';
    apply.disabled = !dirty || !fits;
    cancelAnimationFrame(previewFrame);
    previewFrame = requestAnimationFrame(() => {
      if (!state) return;
      const { html, ratio } = renderPreview(state.body);
      preview.innerHTML = '<div class="body-preview-frame" style="width:' + Math.min(100, ratio * 51) + '%">' + html + '</div>';
    });
  }

  function readVisual() {
    if (state?.mode !== 'visual') return;
    const html = editor.getHTML();
    if (visualSnapshot === html) return;
    visualSnapshot = html;
    const text = rich.textContent.replace(/\u200B/g, '').trim();
    if (html === visualBaseline) state.body = visualOriginal;
    else if (!text && !rich.querySelector('img,hr,table')) state.body = '';
    else state.body = Aura.cleanHtml(html);
    renderDraft();
  }

  function focusEditor() {
    if (state?.mode === 'visual') editor.focus();
    else source.focus({ preventScroll: true });
  }

  function closeLink(restoreFocus = false) {
    linkForm.hidden = true;
    linkButton.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      editor.focus();
      if (linkRange) editor.setSelection(linkRange);
    }
    linkRange = undefined;
  }

  function setMode(mode) {
    if (state.mode === 'visual') readVisual();
    closeLink();
    discardPrompt.hidden = true;
    state.mode = mode;
    visualPane.hidden = mode !== 'visual';
    sourcePane.hidden = mode !== 'source';
    for (const button of dialog.querySelectorAll('[data-write-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.writeMode === mode);
    }
    if (mode === 'visual') {
      visualOriginal = state.body;
      editor.setHTML(visualOriginal);
      visualBaseline = visualSnapshot = editor.getHTML();
    } else {
      source.value = state.body;
    }
    focusEditor();
    renderTools();
    renderDraft();
  }

  function changeHeading(active) {
    editor.modifyBlocks(fragment => {
      for (const block of [...fragment.children]) {
        if (!/^(?:P|DIV|H2|H3|H4)$/.test(block.tagName) || block.querySelector('div,p,ul,ol,table,blockquote,pre')) continue;
        const next = document.createElement(active ? 'p' : 'h2');
        next.append(...block.childNodes);
        block.replaceWith(next);
      }
      return fragment;
    });
  }

  function openLink() {
    const existing = selectionNode()?.closest('a[href]');
    linkRange = editor.getSelection().cloneRange();
    if (existing && linkRange.collapsed) linkRange.selectNodeContents(existing);
    linkForm.hidden = false;
    linkButton.setAttribute('aria-expanded', 'true');
    find('[data-write=unlink]').hidden = !existing && !editor.hasFormat('A');
    linkUrl.value = existing?.getAttribute('href') || '';
    linkUrl.setCustomValidity('');
    linkUrl.focus();
    linkUrl.select();
  }

  function formatText(format) {
    if (format === 'link') { openLink(); return; }
    if (!linkForm.hidden) closeLink(true);
    const active = currentFormats()[format];
    switch (format) {
      case 'heading': changeHeading(active); break;
      case 'bold': if (active) editor.removeBold(); else editor.bold(); break;
      case 'italic': if (active) editor.removeItalic(); else editor.italic(); break;
      case 'underline': if (active) editor.removeUnderline(); else editor.underline(); break;
      case 'bullets': if (active) editor.removeList(); else editor.makeUnorderedList(); break;
      case 'numbered': if (active) editor.removeList(); else editor.makeOrderedList(); break;
      case 'quote': if (active) editor.decreaseQuoteLevel(); else editor.increaseQuoteLevel(); break;
      case 'code': editor.toggleCode(); break;
      case 'clear': editor.removeAllFormatting(); break;
    }
    editor.focus();
    renderTools();
    readVisual();
  }

  function endSession() {
    state = undefined;
    cancelAnimationFrame(previewFrame);
    closeLink();
    discardPrompt.hidden = true;
    dialog.close();
    preview.replaceChildren();
    source.value = '';
    editor.setHTML('');
    visualOriginal = visualBaseline = visualSnapshot = '';
  }

  function confirmCancel() {
    readVisual();
    if (state.body === state.original) { endSession(); return; }
    discardPrompt.hidden = false;
    find('[data-write=keep]').focus();
  }

  function save() {
    readVisual();
    if (apply.disabled) return;
    const { id, body } = state;
    endSession();
    onApply(id, body);
  }

  tools.addEventListener('mousedown', event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  rich.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  });
  editor.addEventListener('pathChange', renderTools);
  editor.addEventListener('input', readVisual);
  source.addEventListener('input', () => {
    state.body = source.value;
    renderDraft();
  });
  linkUrl.addEventListener('input', () => linkUrl.setCustomValidity(''));
  linkForm.addEventListener('submit', event => {
    event.preventDefault();
    const value = linkUrl.value.trim();
    const url = /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(value) ? value : 'https://' + value;
    if (!Aura.safeLink(url) || !URL.canParse(url) || url.toLowerCase() === 'mailto:') {
      linkUrl.setCustomValidity('Enter a web or email address.');
      linkUrl.reportValidity();
      return;
    }
    closeLink(true);
    editor.makeLink(url);
    readVisual();
  });
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { format, snippet, writeMode, write } = button.dataset;
    if (format) formatText(format);
    if (writeMode && writeMode !== state.mode) setMode(writeMode);
    if (snippet) {
      source.setRangeText(snippets[snippet], source.selectionStart, source.selectionEnd, 'end');
      source.dispatchEvent(new Event('input'));
      source.focus();
    }
    switch (write) {
      case 'apply': save(); break;
      case 'cancel': confirmCancel(); break;
      case 'discard': endSession(); break;
      case 'keep': discardPrompt.hidden = true; focusEditor(); break;
      case 'close-link': closeLink(true); break;
      case 'unlink': closeLink(true); editor.removeLink(); readVisual(); break;
    }
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!linkForm.hidden) closeLink(true);
    else if (!discardPrompt.hidden) { discardPrompt.hidden = true; focusEditor(); }
    else confirmCancel();
  });
  dialog.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && linkForm.hidden && discardPrompt.hidden) {
      event.preventDefault();
      save();
    }
  });

  return {
    open(slide, title, mode = 'visual') {
      state = { id: slide.id, original: slide.body, body: slide.body, mode: '' };
      find('#body-slide-name').textContent = title;
      dialog.showModal();
      setMode(mode);
    },
  };
}
