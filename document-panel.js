'use strict';

function createDocumentImporter(dialog, { getProject, onApply }) {
  const find = selector => dialog.querySelector(selector);
  const control = action => find('[data-document=' + action + ']');
  const fileInput = find('#document-file');
  const drop = find('#document-drop');
  const mode = find('#document-mode');
  const pages = find('#document-pages');
  const headings = find('#document-headings');
  const destination = find('#document-destination');
  const status = find('#document-status');
  const preview = find('#document-preview');
  const count = find('#document-count');
  let state;

  function note(message, isError = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', isError);
  }

  function presentable(result) {
    const project = getProject();
    return { ...project, ...(destination.value === 'new' ? result.paperSize : {}), slides: result.slides };
  }

  function render() {
    if (!state) return;
    const { file, name, type, busy, pdf, result } = state;
    find('#document-markdown-options').hidden = type !== 'markdown';
    find('#document-pdf-options').hidden = !pdf;
    find('#document-filename').textContent = file?.name || 'Drop a Markdown or PDF file here';
    find('#document-details').textContent = pdf ? pdf.numPages + (pdf.numPages === 1 ? ' PDF page' : ' PDF pages')
      : type === 'markdown' ? 'Markdown document' : '.md, .markdown, or .pdf';
    control('browse').disabled = busy;
    control('browse').textContent = name ? 'Change file' : 'Choose file';
    for (const input of [headings, mode, pages, destination]) input.disabled = busy;
    control('preview').disabled = busy || (!state.markdown && !pdf);
    control('apply').querySelector('span').textContent = destination.value === 'insert' ? 'Insert slides' : 'Create deck';
    const length = result?.slides.length ?? 0;
    const space = Aura.slideLimit - (destination.value === 'insert' ? getProject().slides.length : 0);
    control('apply').disabled = busy || !length || length > space;
    count.textContent = length + (length === 1 ? ' slide' : ' slides');
    count.hidden = !length;
    if (!length) {
      preview.innerHTML = '<div class="document-empty"><i aria-hidden="true">' + Aura.icon('outline') + '</i><p>Choose a file, then preview the conversion.</p></div>';
      return;
    }
    const project = presentable(result);
    const width = Math.min(100, project.width / project.height * 56.25);
    preview.innerHTML = result.slides.slice(0, 6).map((slide, index) => {
      const draft = Aura.newSlide({ ...project.newSlideDesign, ...slide });
      return '<div class="document-card"><div class="document-frame"><div style="width:' + width + '%">' +
        Aura.renderSlide(draft, project, index) + '</div></div><small>' + Aura.escape(slide.title) + '</small></div>';
    }).join('') + (length > 6 ? '<p class="document-more">+' + (length - 6) + ' more</p>' : '');
    if (length > space) note('The current deck has room for ' + space + ' more slides. Choose a new deck or fewer pages.', true);
  }

  async function chooseFile(file) {
    if (!state || state.busy || !file) return;
    const type = /\.(md|markdown)$/i.test(file.name) ? 'markdown' : /\.pdf$/i.test(file.name) ? 'pdf' : '';
    if (!type) { note('Choose a .md, .markdown, or .pdf file.', true); return; }
    if (file.size > AuraDocuments.fileLimits[type]) {
      note('Choose a ' + (type === 'pdf' ? 'PDF under 100 MB' : 'Markdown file under 2 MB') + '.', true);
      return;
    }
    state.controller.abort();
    const next = { controller: new AbortController(), file, type, name: file.name.replace(/\.(md|markdown|pdf)$/i, '').trim().slice(0, 100), busy: true };
    state = next;
    pages.value = '';
    note(type === 'pdf' ? 'Opening PDF…' : 'Reading Markdown…');
    render();
    try {
      if (type === 'pdf') {
        next.pdf = await AuraDocuments.openPdf(file, next.controller.signal);
        if (state !== next) return;
        pages.placeholder = next.pdf.numPages > Aura.slideLimit ? '1–' + Aura.slideLimit : 'All ' + next.pdf.numPages + ' pages';
        if (next.pdf.numPages > Aura.slideLimit) pages.value = '1–' + Aura.slideLimit;
      } else {
        next.markdown = await file.text();
        if (!next.markdown.trim()) throw new Error('This Markdown file is empty.');
      }
      if (state === next) note('Ready to preview.');
    } catch (error) {
      if (state === next) { next.markdown = undefined; note(error.message, true); }
    } finally {
      next.busy = false;
      if (state === next) render();
    }
  }

  async function convert() {
    const request = state;
    request.busy = true;
    request.result = undefined;
    note('Converting…');
    render();
    try {
      const ratio = getProject().width / getProject().height;
      const options = {
        name: request.name || 'Imported document', ratio, headingLevel: headings.value,
        mode: mode.value, signal: request.controller.signal,
        onProgress: (page, total) => { if (state === request) note('Converting page ' + page + ' of ' + total + '…'); },
      };
      request.result = request.pdf ? await AuraDocuments.convertPdf(request.pdf, {
        ...options, pages: AuraDocuments.readPageRange(pages.value, request.pdf.numPages),
      }) : AuraDocuments.importMarkdown(request.markdown, options);
      if (state === request) summarize();
    } catch (error) {
      if (state === request) note(error.message || 'The file could not be converted.', true);
    } finally {
      request.busy = false;
      if (state === request) render();
    }
  }

  function summarize() {
    const images = state.result?.imageFallbacks ?? 0;
    note(images ? images + (images === 1 ? ' image-only PDF page kept' : ' image-only PDF pages kept') + ' as images.' : '');
  }

  function close() {
    state.controller.abort();
    state = undefined;
    drop.classList.remove('is-dropping');
    preview.replaceChildren();
    dialog.close();
  }

  fileInput.addEventListener('change', () => { chooseFile(fileInput.files[0]); fileInput.value = ''; });
  drop.addEventListener('dragover', event => { event.preventDefault(); if (!state?.busy) drop.classList.add('is-dropping'); });
  drop.addEventListener('dragleave', event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dropping'); });
  drop.addEventListener('drop', event => {
    event.preventDefault();
    drop.classList.remove('is-dropping');
    chooseFile(event.dataTransfer.files[0]);
  });
  function invalidate() {
    if (!state.result) return;
    state.result = undefined;
    note('Preview again to use the new settings.');
    render();
  }
  headings.addEventListener('change', invalidate);
  mode.addEventListener('change', invalidate);
  pages.addEventListener('input', invalidate);
  destination.addEventListener('change', () => { if (state.result) summarize(); render(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('click', event => {
    const button = event.target.closest('[data-document]');
    if (!button || button.disabled) return;
    switch (button.dataset.document) {
      case 'close': close(); break;
      case 'browse': fileInput.click(); break;
      case 'preview': convert(); break;
      case 'apply': {
        const { result, name } = state;
        const target = destination.value;
        close();
        onApply({ ...result, name: name || 'Imported document' }, target);
        break;
      }
    }
  });

  return {
    open() {
      state = { controller: new AbortController() };
      destination.value = 'new';
      headings.value = pages.value = '';
      mode.value = 'image';
      note('');
      render();
      dialog.showModal();
      control('browse').focus({ preventScroll: true });
    },
  };
}
