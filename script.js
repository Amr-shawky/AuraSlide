'use strict';

const {
  slideLimit, palettes, layouts, templates, dimensions, transitions, arts, escape, pad, icon, layoutIcon,
  own, safeColor, newSlide, designFrom, fromTemplate, normalizeProject, slideTheme, renderSlide,
} = Aura;

const $ = selector => document.querySelector(selector);
const workspace = $('.workspace');
const slideList = $('#slide-list');
const inspector = $('#inspector-body');
const mount = $('#canvas-mount');
const viewport = $('#canvas-viewport');
const studioDialog = $('#studio-dialog');
const dialogBody = $('#dialog-body');
const bodyDialog = $('#body-dialog');
const organizerDialog = $('#organizer-dialog');
const documentDialog = $('#document-dialog');
const presentDialog = $('#present-dialog');
const notesField = $('#notes-field');
const imageFile = $('#image-file');
const projectFile = $('#project-file');
const storeKey = 'auraslide.studio.v1';
const outlineStoreKey = 'auraslide.outline.v1';
const past = [];
const future = [];
const outline = { source: '', sections: [], overrides: new Map(), selected: 0, destination: 'insert' };
const currentSlide = () => project.slides[current];
const textOf = (slide) => slide.title.replace(/\s+/g, ' ').trim() || 'Untitled slide';
const i = name => '<i data-icon="' + name + '">' + icon(name) + '</i>';
const pressed = value => ' aria-pressed="' + Boolean(value) + '"';
const option = (value, title, selected) => '<option value="' + escape(value) + '"' + (value === selected ? ' selected' : '') + '>' + escape(title) + '</option>';
const action = (name, label, symbol, className = 'button', attributes = '') =>
  '<button type="button" class="' + className + '" data-action="' + name + '"' + attributes + '>' + (symbol ? i(symbol) : '') + escape(label) + '</button>';

let project = fromTemplate();
let current = 0;
let panel = 'design';
let zoom = 1;
let imageTarget;
let dragId;
let typing;
let cleanupPlayer;
let saveTimer;
let saveRevision = 0;
let readLargeDraft = false;
let toastTimer;
let selectedBackdrop = '';
let backdropCategory = 'all';

const documentImporter = createDocumentImporter(documentDialog, {
  getProject: () => project,
  onApply(result, destination) {
    const slides = result.slides.map(slide => newSlide({ ...project.newSlideDesign, ...slide }));
    if (destination === 'insert') {
      if (slides.length + project.slides.length > slideLimit) { toast('This deck has reached its slide limit.'); return; }
      insertSlides(slides);
    } else {
      const canvas = result.paperSize ? { ...result.paperSize, ratio: 'custom' } : {};
      installProject({ ...project, ...canvas, name: result.name, slides });
    }
    toast(slides.length + (slides.length === 1 ? ' slide imported' : ' slides imported'));
  },
});

const organizer = createSlideOrganizer(organizerDialog, {
  getState: () => ({ project, current, canUndo: past.length > 0, canRedo: future.length > 0 }),
  applySlides(slides) {
    const remaining = new Set(slides.map(slide => slide.id));
    const target = project.slides.slice(current).find(slide => remaining.has(slide.id))
      ?? project.slides.slice(0, current).findLast(slide => remaining.has(slide.id));
    const index = slides.findIndex(slide => slide.id === target.id);
    commit({ ...project, slides }, index);
    refresh();
  },
  openSlide(id) {
    selectSlide(project.slides.findIndex(slide => slide.id === id), true);
    $('.slide-item.current .slide-select')?.focus({ preventScroll: true });
  },
  stepHistory(direction) {
    if (direction === 'undo') historyStep(past, future);
    else historyStep(future, past);
  },
});

const bodyEditor = createBodyEditor(bodyDialog, {
  renderPreview(body) {
    return {
      html: renderSlide({ ...currentSlide(), body }, project, current),
      ratio: project.width / project.height,
    };
  },
  onApply(slideId, body) {
    if (currentSlide().id === slideId && updateSlide({ body })) {
      afterEdit();
      toast('Slide body updated');
    }
  },
});

const style = document.createElement('style');
style.textContent = auraSlideStyles + presenterStyles;
document.head.append(style);

function restoreDraft(saved) {
  project = normalizeProject(saved.project);
  current = Number.isInteger(saved.current) ? Math.max(0, Math.min(saved.current, project.slides.length - 1)) : 0;
}

try {
  const saved = JSON.parse(localStorage.getItem(storeKey));
  if (!saved || saved.storage === 'indexeddb') readLargeDraft = true;
  else restoreDraft(saved);
} catch {
  readLargeDraft = true;
}

try {
  const source = sessionStorage.getItem(outlineStoreKey);
  if (source) outline.source = source.slice(0, AuraOutline.maxLength);
} catch {
  // The outline still works without session storage.
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('visible'), 2800);
}

async function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const status = $('#save-status');
  const revision = saveRevision;
  const snapshot = { project, current };
  try {
    let savedInline = false;
    try {
      const serialized = JSON.stringify(snapshot);
      if (serialized.length <= 1_500_000) {
        localStorage.setItem(storeKey, serialized);
        savedInline = true;
      }
    } catch {
      // The database is also available when the smaller store is full.
    }
    if (!savedInline) {
      await AuraDrafts.write(storeKey, snapshot);
      if (revision !== saveRevision) return;
      try { localStorage.setItem(storeKey, '{"storage":"indexeddb"}'); }
      catch { /* The database can still be reopened without a marker. */ }
    }
    if (revision === saveRevision) {
      status.innerHTML = '<i></i> Saved locally';
      delete status.dataset.error;
    }
  } catch {
    if (revision === saveRevision) {
      status.innerHTML = '<i></i> Local save unavailable';
      status.dataset.error = '';
    }
  }
}

function queueSave() {
  clearTimeout(saveTimer);
  saveRevision++;
  $('#save-status').innerHTML = '<i></i> Saving…';
  saveTimer = setTimeout(flushSave, 200);
}

function commit(nextProject, nextIndex = current, group = '') {
  const now = Date.now();
  if (!group || typing?.name !== group || now - typing.time > 900) {
    past.push({ project, current });
    if (past.length > 60) past.shift();
  }
  typing = group ? { name: group, time: now } : undefined;
  future.length = 0;
  project = nextProject;
  current = nextIndex;
  queueSave();
}

function updateSlide(changes, group, index = current) {
  const slides = project.slides.slice();
  const slide = slides[index];
  if (Object.entries(changes).every(([key, value]) => slide[key] === value)) return false;
  slides[index] = { ...slide, ...changes };
  commit({ ...project, slides }, current, group);
  return true;
}

function historyStep(source, destination) {
  if (!source.length) return;
  destination.push({ project, current });
  ({ project, current } = source.pop());
  typing = undefined;
  queueSave();
  refresh();
}

function renderHistory() {
  $('[data-action=undo]').disabled = !past.length;
  $('[data-action=redo]').disabled = !future.length;
}

function renderThumbnail(index) {
  return '<span class="slide-thumbnail" aria-hidden="true" inert>' + renderSlide(project.slides[index], project, index) + '</span>';
}

function renderList() {
  slideList.style.setProperty('--thumb-ratio', Math.max(.75, Math.min(3, project.width / project.height)));
  $('#slide-count').textContent = project.slides.length;
  slideList.innerHTML = project.slides.map((slide, index) => {
    const title = escape(textOf(slide));
    const selected = index === current;
    return '<li class="slide-item' + (selected ? ' current' : '') + '" data-slide-id="' + escape(slide.id) + '" draggable="true">' +
      '<span class="slide-number" aria-hidden="true">' + pad(index + 1) + '</span>' +
      '<button class="slide-select" data-action="select" data-index="' + index + '" aria-current="' + (selected ? 'true' : 'false') + '" aria-label="Slide ' + (index + 1) + ', ' + title + '">' +
      renderThumbnail(index) + '<span class="thumb-name">' + title + '</span></button>' +
      action('slide-menu', '', 'more', 'icon-button thumb-more', ' data-index="' + index + '" aria-label="Actions for slide ' + (index + 1) + '" title="Slide actions"') + '</li>';
  }).join('');
}

function updateThumbnail() {
  const button = $('.slide-item.current .slide-select');
  if (!button) return;
  button.querySelector('.slide-thumbnail').outerHTML = renderThumbnail(current);
  button.querySelector('.thumb-name').textContent = textOf(currentSlide());
  button.setAttribute('aria-label', 'Slide ' + (current + 1) + ', ' + textOf(currentSlide()));
}

function resizeCanvas() {
  const box = mount.firstElementChild;
  if (!box) return;
  const style = getComputedStyle(mount);
  const width = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const ratio = project.width / project.height;
  box.style.width = Math.max(1, Math.min(width, height * ratio, 1300) * zoom) + 'px';
  $('#zoom-value').textContent = zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%';
}

function renderNotes() {
  const notes = currentSlide().notes;
  if (notesField.value !== notes) notesField.value = notes;
  $('#notes-preview').textContent = notes.split(/\r?\n/, 1)[0];
}

function renderStage() {
  mount.innerHTML = renderSlide(currentSlide(), project, current);
  const editBody = $('.stage [data-action=edit-body]');
  editBody.disabled = currentSlide().layout === 'page';
  editBody.title = editBody.disabled ? 'Reimport as editable text or choose a text layout.' : 'Edit slide body · E';
  const ratio = { wide: '16:9', classic: '4:3', square: '1:1', portrait: '4:5', custom: project.width + ' × ' + project.height };
  $('#canvas-label').textContent = 'Canvas / ' + ratio[project.ratio];
  $('#stage-page').textContent = pad(current + 1) + ' / ' + pad(project.slides.length);
  $('#inspector-index').textContent = 'SLIDE ' + pad(current + 1);
  $('[data-action=previous]').disabled = current === 0;
  $('[data-action=next]').disabled = current === project.slides.length - 1;
  renderNotes();
  resizeCanvas();
}

function selectSlide(index, focus = false) {
  if (index < 0 || index >= project.slides.length || index === current) return;
  typing = undefined;
  current = index;
  renderList();
  renderInspector();
  renderStage();
  const item = $('.slide-item.current');
  item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (focus) item.querySelector('.slide-select').focus({ preventScroll: true });
  queueSave();
}

function field(label, name, value, attributes = '') {
  return '<label class="field">' + label + '<input data-field="' + name + '" value="' + escape(value) + '" ' + attributes + '></label>';
}

function textarea(label, name, value, attributes = '') {
  const id = 'slide-field-' + name;
  return '<div class="field"><label for="' + id + '">' + label + '</label><textarea id="' + id + '" data-field="' + name + '" ' + attributes + '>' +
    escape(value) + '</textarea></div>';
}

function heading(title, side = '') {
  return '<div class="section-heading"><h3>' + title + '</h3>' + side + '</div>';
}

function designPanel(slide) {
  const availableLayouts = Object.entries(layouts).filter(([key]) => key !== 'page' || slide.pageImage);
  const layoutButtons = availableLayouts.map(([key, title]) =>
    '<button class="layout-option" data-action="layout" data-value="' + key + '"' + pressed(slide.layout === key) + '>' + layoutIcon(key) + title + '</button>').join('');
  const active = slide.theme || project.theme;
  const paletteButtons = Object.entries(palettes).map(([key, palette]) => {
    const label = escape(palette.name);
    return '<button class="palette-option" data-action="theme" data-value="' + key + '" aria-label="' + label + ' theme" title="' + label + '" style="--swatch:' + palette.bg + ';--swatch-ink:' + palette.accent + '"' +
      pressed(active === key) + '>' + (active === key ? icon('check') : '') + '</button>';
  }).join('');
  const colors = slideTheme(slide, project);
  const gallerySlots = ['image2','image3'].map((slot, index) =>
    '<div class="inspector-actions gallery-slot">' + action('image', (slide[slot] ? 'Replace image ' : 'Add image ') + (index + 2), 'image', 'button', ' data-value="' + slot + '"') +
    (slide[slot] ? action('remove-image', 'Remove', 'trash', 'button', ' data-value="' + slot + '"') : '') + '</div>').join('');
  return '<section class="inspector-section">' + heading('Layout', '<small>' + availableLayouts.length + ' layouts</small>') +
    '<div class="layout-grid">' + layoutButtons + '</div><div class="inspector-actions">' +
    action('remember-design', 'Use this design for new slides', 'check') + '</div></section>' +
    '<section class="inspector-section">' + heading('Background', action('backgrounds', 'Browse', '', 'section-link')) +
    '<p class="content-hint">' + escape(auraBackgrounds[slide.background]?.name || 'Theme color') + '</p></section>' +
    '<section class="inspector-section">' + heading('Slide theme', '<small>' + escape(palettes[active].name) + '</small>') +
    '<div class="palette-grid">' + paletteButtons + '</div><div class="inspector-actions">' +
    action('use-deck-theme', 'Use deck theme', '', 'button', slide.theme || Object.keys(slide.colors).length ? '' : ' disabled') +
    action('apply-theme', 'Apply to deck') + '</div></section>' +
    '<section class="inspector-section">' + heading('Artwork', action('image', slide.image ? 'Replace image' : 'Upload image', '', 'section-link')) +
    '<label class="section-select">Pattern<select data-setting="art">' + Object.entries(arts).map(([key, title]) => option(key, title, slide.art)).join('') + '</select></label>' +
    (slide.image ? '<div class="inspector-actions">' + action('remove-image', 'Remove image', 'trash') + '</div>' : '') +
    (slide.layout === 'gallery' ? gallerySlots : '') + '</section>' +
    '<section class="inspector-section"><details' + (Object.keys(slide.colors).length ? ' open' : '') + '><summary>Custom colors</summary><div class="color-fields">' +
    field('Background', 'bg', colors.bg, 'type="color"') + field('Text', 'ink', colors.ink, 'type="color"') + field('Accent', 'accent', colors.accent, 'type="color"') +
    '</div>' + action('reset-colors', 'Reset colors', '', 'button', Object.keys(slide.colors).length ? '' : ' disabled') + '</details></section>';
}

function contentPanel(slide) {
  const metrics = [0, 1, 2].map(index => {
    const entry = slide.metrics[index] || { value: '', label: '' };
    return '<div class="metric-fields">' +
      field('Value ' + (index + 1), 'metric-' + index + '-value', entry.value, 'maxlength="20"') +
      field('Label ' + (index + 1), 'metric-' + index + '-label', entry.label, 'maxlength="70"') + '</div>';
  }).join('');
  const chart = Array.from({ length: 5 }, (_, index) => {
    const entry = slide.chart[index] || { value: '', label: '' };
    return '<div class="metric-fields">' +
      field('Value ' + (index + 1), 'chart-' + index + '-value', entry.value, 'type="number" min="0" step="any"') +
      field('Label ' + (index + 1), 'chart-' + index + '-label', entry.label, 'maxlength="70"') + '</div>';
  }).join('');
  return '<section class="inspector-section">' + heading('Slide body') +
    '<div class="inspector-actions">' + action('edit-body', 'Edit body', 'pen') +
    action('edit-body-source', 'HTML source', 'code') + '</div></section>' +
    '<section class="inspector-section">' + heading('Slide text') +
    field('Eyebrow', 'label', slide.label, 'maxlength="140" placeholder="Optional section label"') +
    textarea('Title', 'title', slide.title, 'rows="2" maxlength="300" placeholder="Slide title"') +
    textarea('Caption', 'caption', slide.caption, 'rows="2" maxlength="500" placeholder="Optional caption"') +
    field('Footer', 'footer', slide.footer, 'maxlength="140" placeholder="Optional footer label"') +
    (slide.image ? field('Image description', 'imageAlt', slide.imageAlt, 'maxlength="200" placeholder="Describe informative images"') : '') +
    (slide.layout === 'gallery' && slide.image2 ? field('Image 2 description', 'image2Alt', slide.image2Alt, 'maxlength="200"') : '') +
    (slide.layout === 'gallery' && slide.image3 ? field('Image 3 description', 'image3Alt', slide.image3Alt, 'maxlength="200"') : '') +
    '</section>' +
    (slide.layout === 'metrics' ? '<section class="inspector-section">' + heading('Metrics') + metrics + '</section>' : '') +
    (slide.layout === 'chart' ? '<section class="inspector-section">' + heading('Chart data') + '<p class="content-hint">Enter up to five non-negative values.</p>' + chart + '</section>' : '');
}

function renderInspector() {
  const isDesign = panel === 'design';
  for (const button of document.querySelectorAll('.inspector-tabs [data-action], .toolbar [data-action=design], .toolbar [data-action=content]')) {
    const active = button.dataset.action === panel;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  }
  inspector.innerHTML = isDesign ? designPanel(currentSlide()) : contentPanel(currentSlide());
}

function refresh() {
  if ($('#deck-name').value !== project.name) $('#deck-name').value = project.name;
  renderList();
  renderStage();
  renderInspector();
  renderHistory();
}

function afterEdit() {
  updateThumbnail();
  renderStage();
  renderHistory();
}

function showPanel(name, focusField = '') {
  if (workspace.classList.contains('is-focused')) toggleFocus();
  panel = name;
  renderInspector();
  if (focusField) $('[data-field=' + focusField + ']').focus();
  else if (matchMedia('(max-width: 700px)').matches) $('.inspector').scrollIntoView({ block: 'start' });
}

function openBodyEditor(mode) {
  if (currentSlide().layout === 'page') { toast('Choose a text layout or reimport this PDF as editable text.'); return; }
  bodyEditor.open(currentSlide(), textOf(currentSlide()), mode);
}

function insertSlide() {
  if (project.slides.length >= slideLimit) { toast('This deck has reached ' + slideLimit + ' slides.'); return; }
  const slides = project.slides.slice();
  const index = current + 1;
  slides.splice(index, 0, newSlide({ ...project.newSlideDesign, title: 'Untitled slide' }));
  commit({ ...project, slides }, index);
  refresh();
  $('.slide-item.current').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  toast('Slide added');
}

function duplicateSlide(index) {
  if (project.slides.length >= slideLimit) { toast('This deck has reached ' + slideLimit + ' slides.'); return; }
  const slides = project.slides.slice();
  slides.splice(index + 1, 0, newSlide(project.slides[index]));
  commit({ ...project, slides }, index + 1);
  refresh();
  $('.slide-item.current').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  toast('Slide duplicated');
}

function removeSlide(index) {
  if (project.slides.length === 1) return;
  const slides = project.slides.filter((slide, position) => position !== index);
  const nextIndex = current > index ? current - 1 : Math.min(current, slides.length - 1);
  commit({ ...project, slides }, nextIndex);
  refresh();
  $('.slide-item.current .slide-select').focus({ preventScroll: true });
  toast('Slide deleted · Undo available');
}

function moveSlide(index, target) {
  if (index === target || index < 0 || target < 0 || target >= project.slides.length) return;
  const slides = project.slides.slice();
  const [slide] = slides.splice(index, 1);
  slides.splice(target, 0, slide);
  const active = currentSlide().id;
  commit({ ...project, slides }, slides.findIndex(entry => entry.id === active));
  refresh();
  slideList.children[target].querySelector('.slide-select').focus({ preventScroll: true });
  toast('Slide moved to position ' + (target + 1));
}

function toggleFocus() {
  const focused = workspace.classList.toggle('is-focused');
  $('[data-action=focus]').setAttribute('aria-pressed', focused);
  resizeCanvas();
}

function openDialog(title, description, markup, wide = false) {
  $('#dialog-title').textContent = title;
  $('#dialog-description').textContent = description;
  dialogBody.innerHTML = markup;
  studioDialog.classList.toggle('wide', wide);
  if (!studioDialog.open) studioDialog.showModal();
  studioDialog.scrollTop = 0;
}

function dialogOption(name, label, description, symbol, attributes = '') {
  return '<button class="dialog-option" data-action="' + name + '"' + attributes + '>' +
    i(symbol) + '<span>' + escape(label) + '<small>' + escape(description) + '</small></span>' + i('right') + '</button>';
}

function showTemplates() {
  openDialog('Template gallery', 'Start with an editable design.', '<div class="template-search">' + i('search') +
    '<input id="template-search" type="search" placeholder="Search by name or category" aria-label="Search templates"></div><div class="template-grid" id="template-grid"></div>' +
    '<div class="dialog-actions">' + action('blank-deck', 'Start blank', 'plus') + action('outline', 'Build from outline', 'outline') +
    action('document-import', 'Import document', 'upload') +
    action('import', 'Open project', 'folder') + '</div>', true);
  renderTemplates('');
  $('#template-search').focus();
}

function renderTemplates(query) {
  const matches = templates.filter(template => (template.name + ' ' + template.type).toLowerCase().includes(query.trim().toLowerCase()));
  $('#template-grid').innerHTML = matches.map(template => {
    const sample = fromTemplate(template);
    return '<button class="template-card" data-action="use-template" data-value="' + template.id + '"><span class="template-preview" aria-hidden="true" inert>' +
      renderSlide(sample.slides[0], sample, 0) + '</span><span class="template-copy">' + escape(template.name) + '<small>' + escape(template.type) + '</small></span></button>';
  }).join('') || '<p class="dialog-hint">No matching templates.</p>';
}

function showBackgrounds() {
  selectedBackdrop = currentSlide().background;
  backdropCategory = 'all';
  openDialog('Background library', 'Preview a background for this slide or save the full design for new slides.', `
    <div class="backdrop-browser">
      <div class="backdrop-workbench">
        <section aria-label="Available backgrounds">
          <div class="backdrop-filter" role="group" aria-label="Background type">
            ${[['all','All'], ['images','Images'], ['patterns','Patterns']].map(([key, label]) =>
              action('background-filter', label, '', 'button', ' data-value="' + key + '"' + pressed(key === 'all'))).join('')}
          </div>
          <div id="backdrop-grid" class="backdrop-grid"></div>
        </section>
        <section class="backdrop-review" aria-labelledby="backdrop-review-title">
          <div class="section-heading"><h3 id="backdrop-review-title">Slide preview</h3><span id="backdrop-name" class="pill"></span></div>
          <div id="backdrop-preview" class="document-preview backdrop-preview" inert></div>
        </section>
      </div>
      <div class="backdrop-footer">
        <p class="dialog-hint">New slides currently use ${escape(layouts[project.newSlideDesign.layout])} · ${escape(auraBackgrounds[project.newSlideDesign.background]?.name ?? 'Theme color')}.</p>
        ${action('apply-background', 'Apply to slide')}
        ${action('default-background', 'Apply & use for new slides', 'check', 'button primary')}
      </div>
    </div>`, true);
  renderBackgrounds();
}

function renderBackgrounds() {
  const slide = currentSlide();
  const selected = auraBackgrounds[selectedBackdrop];
  const options = [['', { name: 'Theme color', bg: palettes[slide.theme || project.theme].bg }], ...Object.entries(auraBackgrounds)];
  const visible = options.filter(([key, option]) => backdropCategory === 'all' ||
    (key && (backdropCategory === 'images' ? Boolean(option.image) : !option.image)));
  $('#backdrop-grid').innerHTML = visible.map(([key, option]) =>
    '<button class="backdrop-card" type="button" data-action="choose-background" data-value="' + key + '"' + pressed(key === selectedBackdrop) + '>' +
    '<span class="backdrop-swatch" aria-hidden="true" style="--slide-bg:' + option.bg + '"><span class="slide-backdrop backdrop-' + key + '">' +
    (option.image ? '<img src="' + escape(option.image) + '" alt="">' : '') + '</span></span><span>' + escape(option.name) + '</span></button>').join('');
  for (const button of dialogBody.querySelectorAll('[data-action=background-filter]')) {
    button.setAttribute('aria-pressed', button.dataset.value === backdropCategory);
  }
  $('#backdrop-name').textContent = selected?.name ?? 'Theme color';
  const width = Math.min(100, project.width / project.height * 56.25);
  $('#backdrop-preview').innerHTML = '<div class="backdrop-preview-frame" style="width:' + width + '%">' +
    renderSlide({ ...slide, background: selectedBackdrop }, project, current) + '</div>';
}

function applyBackground(asDefault) {
  const slide = { ...currentSlide(), background: selectedBackdrop };
  if (asDefault) {
    const slides = project.slides.slice();
    slides[current] = slide;
    commit({ ...project, slides, newSlideDesign: designFrom(slide) });
  } else {
    updateSlide({ background: selectedBackdrop });
  }
  studioDialog.close();
  refresh();
  toast(asDefault ? 'Background applied. New slides will use this design.' : 'Background applied');
}

function installProject(replacement) {
  commit(replacement, 0);
  studioDialog.close();
  refresh();
  slideList.scrollTop = 0;
  slideList.scrollLeft = 0;
  toast('Deck opened · Undo available');
}

function showTemplateChoice(template) {
  openDialog(template.name, 'Open this template as a new deck or add its slides to the current deck.',
    dialogOption('template-replace', 'Open as new deck', 'You can undo this to return to your current deck.', 'folder', ' data-value="' + template.id + '"') +
    dialogOption('template-append', 'Add slides to this deck', 'Insert the template after the selected slide.', 'plus', ' data-value="' + template.id + '"') +
    '<div class="dialog-actions">' + action('templates', 'Back to templates') + '</div>');
  $('[data-action=template-replace]').focus();
}

function appendTemplate(template) {
  const imported = fromTemplate(template);
  if (project.slides.length + imported.slides.length > slideLimit) { toast('Adding this template would exceed ' + slideLimit + ' slides.'); return; }
  insertSlides(imported.slides.map(slide => ({ ...slide, theme: slide.theme || imported.theme })));
  toast('Template slides added');
}

function insertSlides(incoming) {
  const slides = project.slides.slice();
  const index = current + 1;
  slides.splice(index, 0, ...incoming);
  commit({ ...project, slides }, index);
  studioDialog.close();
  refresh();
  $('.slide-item.current').scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function showOutline() {
  openDialog('Outline builder', 'Turn notes into editable slides and preview each one before adding it.', `
    <div class="outline-builder">
      <div class="outline-workbench">
        <section class="outline-source" aria-labelledby="outline-source-label">
          <div class="outline-heading">
            <label id="outline-source-label" for="outline-source">Your outline</label>
            ${action('outline-example', 'Load example', 'outline')}
          </div>
          <textarea id="outline-source" maxlength="${AuraOutline.maxLength}" aria-describedby="outline-guide"
            placeholder="# Project update&#10;- What changed&#10;- What comes next"></textarea>
          <p id="outline-guide" class="dialog-hint">Use <code>#</code> for slide titles, <code>-</code> for bullets, and <code>---</code> to split sections. In plain text, blank lines start new slides.</p>
          <details class="outline-guide">
            <summary>Quotes, metrics, and notes</summary>
            <p><code>&gt; A quotation</code> creates a quote. Add two or three metric lines like <code>24% | Signup lift</code>. Start a line with <code>Notes:</code> to keep it in speaker notes.</p>
          </details>
        </section>
        <section class="outline-previews" aria-labelledby="outline-preview-title">
          <div class="outline-heading">
            <h3 id="outline-preview-title">Slide preview</h3>
            <span id="outline-count" class="pill" role="status"></span>
          </div>
          <div id="outline-preview" class="outline-preview"></div>
          <div class="section-select" id="outline-layout-field">
            <label for="outline-layout">Layout</label><select id="outline-layout"></select>
          </div>
          <ol class="outline-slide-list" id="outline-slide-list" aria-label="Generated slides"></ol>
        </section>
      </div>
      <div class="outline-footer">
        <div class="section-select outline-destination">
          <label for="outline-destination">Destination</label>
          <select id="outline-destination">
            ${option('insert', 'After selected slide', outline.destination)}
            ${option('new', 'Create a new deck', outline.destination)}
          </select>
        </div>
        <span id="outline-message" class="dialog-hint" role="status"></span>
        ${action('outline-apply', 'Insert slides', 'plus', 'button primary', ' disabled')}
      </div>
    </div>`, true);
  const source = $('#outline-source');
  source.value = outline.source;
  updateOutlineSource(outline.source);
  source.focus({ preventScroll: true });
}

function selectedOutlineLayout(section) {
  return outline.overrides.get(section.key) || section.layout;
}

function updateOutlineSource(source) {
  if (outline.source !== source) {
    outline.source = source;
    try {
      sessionStorage.setItem(outlineStoreKey, source);
    } catch {
      // Keep the draft in memory when storage is unavailable.
    }
  }
  outline.sections = AuraOutline.parse(source);
  const sections = new Map(outline.sections.map(section => [section.key, section]));
  for (const [key, layout] of outline.overrides) {
    const section = sections.get(key);
    if (!section || (layout === 'metrics' && !section.metrics.length)) outline.overrides.delete(key);
  }
  outline.selected = Math.max(0, Math.min(outline.selected, outline.sections.length - 1));
  renderOutline();
}

function renderOutline() {
  const { sections, selected, destination } = outline;
  const total = sections.length;
  const section = sections[selected];
  const preview = $('#outline-preview');
  const layoutField = $('#outline-layout-field');
  const list = $('#outline-slide-list');
  const scrollTop = list.scrollTop;
  const insertAfter = destination === 'insert';
  const remaining = slideLimit - (insertAfter ? project.slides.length : 0);
  $('#outline-count').textContent = total + (total === 1 ? ' slide' : ' slides');
  $('[data-action=outline-example]').disabled = Boolean(outline.source.trim());
  const apply = $('[data-action=outline-apply]');
  apply.disabled = total === 0 || total > remaining;
  apply.lastChild.textContent = insertAfter ? 'Insert slides' : 'Create deck';
  $('#outline-message').textContent = total > remaining
    ? (insertAfter ? 'This deck has room for ' + remaining + ' more slides.' : 'Use ' + slideLimit + ' slides or fewer.')
    : '';

  layoutField.hidden = !section;
  if (section) {
    const layout = selectedOutlineLayout(section);
    const draft = newSlide({ ...project.newSlideDesign, ...AuraOutline.build(section, layout) });
    const baseWidth = Math.min(100, project.width / project.height * 52);
    preview.innerHTML = '<div class="outline-slide-frame" style="width:' + baseWidth + '%">' +
      renderSlide(draft, { ...project, slides: sections }, selected) + '</div>';
    const permitted = ['cover', 'split', 'quote', 'editorial', 'manifesto', 'blank'];
    if (section.metrics.length) permitted.push('metrics');
    const override = outline.overrides.get(section.key);
    $('#outline-layout').innerHTML = option('', 'Automatic · ' + layouts[section.layout], override || '') +
      permitted.map(key => option(key, layouts[key], override)).join('');
  } else {
    preview.innerHTML = '<div class="outline-empty">' + i('outline') + '<p>Type or paste an outline to see your slides.</p></div>';
  }

  list.hidden = !total;
  list.innerHTML = sections.map((entry, index) => {
    const outlineLayout = selectedOutlineLayout(entry);
    const brief = entry.title || entry.quotation || 'Untitled slide';
    return '<li><button class="outline-slide-choice" type="button" data-action="outline-select" data-index="' + index +
      '" aria-current="' + (selected === index) + '"><span class="outline-slide-number">' + pad(index + 1) + '</span>' +
      '<span class="outline-slide-title">' + escape(brief) + '</span>' +
      (entry.notes ? '<span class="outline-slide-notes" title="Speaker notes" aria-label="Speaker notes">' + i('note') + '</span>' : '') +
      '<small>' + layouts[outlineLayout] + '</small></button></li>';
  }).join('');
  list.scrollTop = scrollTop;
}

function applyOutline() {
  const sections = outline.sections;
  const insertAfter = outline.destination === 'insert';
  if (!sections.length || sections.length + (insertAfter ? project.slides.length : 0) > slideLimit) return;
  const slides = sections.map(section => newSlide({ ...project.newSlideDesign, ...AuraOutline.build(section, selectedOutlineLayout(section)) }));
  if (insertAfter) {
    insertSlides(slides);
    toast(slides.length + (slides.length === 1 ? ' slide added from outline' : ' slides added from outline'));
  } else {
    installProject({ ...project, name: textOf(slides[0]).slice(0, 100), slides });
  }
}

function selectOutlineSlide(index) {
  if (index < 0 || index >= outline.sections.length) return;
  outline.selected = index;
  renderOutline();
  const active = $('.outline-slide-choice[aria-current=true]');
  active.focus({ preventScroll: true });
  active.scrollIntoView({ block: 'nearest' });
}

function showDeckSettings() {
  const ratioOptions = { wide: 'Widescreen · 16:9', classic: 'Classic · 4:3', square: 'Square · 1:1', portrait: 'Portrait · 4:5', custom: 'Custom' };
  const select = (label, key, choices) => '<label class="field">' + label + '<select data-deck="' + key + '">' +
    Object.entries(choices).map(([value, title]) => option(value, title, project[key])).join('') + '</select></label>';
  openDialog('Deck settings', 'Set the canvas, base theme, and playback transition.',
    select('Canvas format', 'ratio', ratioOptions) +
    '<div class="size-fields"' + (project.ratio === 'custom' ? '' : ' hidden') + '>' +
    '<label class="field">Width (px)<input type="number" data-deck="width" min="160" max="8000" value="' + project.width + '"></label>' +
    '<label class="field">Height (px)<input type="number" data-deck="height" min="160" max="8000" value="' + project.height + '"></label></div>' +
    select('Base theme', 'theme', Object.fromEntries(Object.entries(palettes).map(([key, value]) => [key, value.name]))) +
    select('Slide transition', 'transition', transitions) +
    '<p class="dialog-hint">New slides use ' + escape(layouts[project.newSlideDesign.layout]) + ' · ' +
    escape(auraBackgrounds[project.newSlideDesign.background]?.name ?? 'Theme color') + '.</p>' +
    '<div class="dialog-actions">' + action('close-dialog', 'Done', 'check', 'button primary') + '</div>');
}

function showSlideMenu(index) {
  const entry = ' data-index="' + index + '"';
  openDialog('Slide ' + pad(index + 1), textOf(project.slides[index]),
    dialogOption('duplicate', 'Duplicate slide', 'Insert a copy after this slide.', 'copy', entry) +
    dialogOption('move-up', 'Move earlier', 'Swap with the preceding slide.', 'up', entry + (index === 0 ? ' disabled' : '')) +
    dialogOption('move-down', 'Move later', 'Swap with the following slide.', 'down', entry + (index === project.slides.length - 1 ? ' disabled' : '')) +
    dialogOption('delete', 'Delete slide', 'You can restore it with Undo.', 'trash', entry + (project.slides.length === 1 ? ' disabled' : '')));
}

function showHelp() {
  const shortcuts = [
    ['New slide', 'N'], ['Previous or next slide', '← / →'], ['Undo', 'Ctrl / ⌘ + Z'],
    ['Redo', 'Ctrl / ⌘ + Shift + Z'], ['Open Outline builder', 'O'], ['Edit slide body', 'E'], ['Present from this slide', 'P'],
    ['Organize slides', 'S'], ['Focus mode', 'F'], ['Open shortcuts', '?'], ['Exit presentation or dialog', 'Esc'],
  ];
  openDialog('Keyboard shortcuts', '', '<dl class="shortcut-list">' +
    shortcuts.map(([label, keys]) => '<div><dt>' + label + '</dt><dd><kbd>' + keys + '</kbd></dd></div>').join('') + '</dl>');
}

function playerData({ start = 0, includeNotes = true, embed = false } = {}) {
  const resolveImage = embed ? src => auraAssets[src] || src : undefined;
  const playerIcons = ['left','right','expand','close','pen','marker','pointer','trash','note'];
  return {
    title: project.name.trim() || 'Untitled deck', start, ratio: project.width / project.height,
    transition: project.transition, hasNotes: includeNotes,
    icons: Object.fromEntries(playerIcons.map(name => [name, icon(name)])),
    slides: project.slides.map((slide, index) => ({
      title: textOf(slide), notes: includeNotes ? slide.notes : '',
      html: renderSlide(slide, project, index, { resolveImage }),
    })),
  };
}

function present() {
  cleanupPlayer?.();
  presentDialog.showModal();
  cleanupPlayer = startAuraPlayer(presentDialog, playerData({ start: current }), () => presentDialog.close());
}

function showExport() {
  openDialog('Export deck', 'Choose how you want to share or keep working on this deck.',
    '<label class="field export-notes"><span><input id="export-notes" type="checkbox"> Include speaker notes in presentation HTML</span></label>' +
    dialogOption('download-html', 'Interactive HTML', 'Open and present offline in a browser.', 'play') +
    dialogOption('print', 'Print / Save as PDF', 'Print one slide per page from your browser.', 'download') +
    dialogOption('download-project', 'Editable project', 'Save a JSON copy to open again in AuraSlide.', 'folder'));
}

function filename() {
  return (project.name.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 80).replace(/[. ]+$/, '') || 'AuraSlide');
}

function download(contents, type, extension) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename() + extension;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function fontCss() {
  return '@font-face{font-family:Manrope;font-weight:400 800;src:url(' + auraAssets['assets/manrope.woff2'] +
    ') format("woff2")}@font-face{font-family:"Space Grotesk";font-weight:400 700;src:url(' +
    auraAssets['assets/space-grotesk.woff2'] + ') format("woff2")}';
}

function exportHtml() {
  const data = playerData({ includeNotes: $('#export-notes').checked, embed: true });
  const encoded = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + escape(data.title) + '</title><!--\n' + auraFontLicenses + '\n--><style>' + fontCss() + auraSlideStyles + presenterStyles + '</style><body class="standalone">' +
    '<script>(' + startAuraPlayer.toString() + ')(document.body,' + encoded + ');<' + '/script></body></html>';
  download(html, 'text/html;charset=utf-8', '.html');
  studioDialog.close();
  toast('Presentation exported');
}

function printDeck() {
  const printWindow = window.open('', '_blank');
  if (!printWindow) { toast('Allow pop-ups to open the print preview.'); return; }
  const data = playerData({ includeNotes: false, embed: true });
  const width = +(data.ratio >= 1 ? 250 : 250 * data.ratio).toFixed(2);
  const height = +(data.ratio <= 1 ? 250 : 250 / data.ratio).toFixed(2);
  const printCss = '@page{size:' + width + 'mm ' + height + 'mm;margin:0}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}' +
    'body{margin:0;background:#151715}.print-bar{padding:10px;color:#fff;font:14px system-ui;text-align:center}.print-bar button{padding:7px 12px}' +
    '.aura-slide{width:min(100%,' + width + 'mm);margin:0 auto 8px}@media print{.print-bar{display:none}.aura-slide{margin:0;width:' + width +
    'mm;height:' + height + 'mm;aspect-ratio:auto;break-after:page}.aura-slide:last-child{break-after:auto}}';
  printWindow.document.open();
  printWindow.document.write('<!doctype html><html lang="en"><meta charset="utf-8"><title>' + escape(data.title) + '</title><style>' +
    fontCss() + auraSlideStyles + printCss + '</style><body><div class="print-bar"><button id="print">Print / Save as PDF</button></div>' +
    data.slides.map(slide => slide.html).join('') + '</body></html>');
  printWindow.document.close();
  printWindow.document.querySelector('#print').addEventListener('click', () => printWindow.print());
  studioDialog.close();
}

function loadImage(file) {
  const { targetId, slot } = imageTarget ?? { targetId: currentSlide().id, slot: 'image' };
  if (!file) return;
  if (!/^image\/(?:png|jpeg|webp|gif|avif)$/i.test(file.type) || file.size > 16 * 1024 * 1024) {
    toast('Choose a PNG, JPEG, WebP, GIF, or AVIF under 16 MB.');
    return;
  }
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(url);
    const index = project.slides.findIndex(slide => slide.id === targetId);
    if (index < 0) { toast('The target slide was removed.'); return; }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL('image/webp', .86);
    if (data.length > 2_000_000) data = canvas.toDataURL('image/webp', .65);
    if (data.length > 2_000_000 || data === 'data:,') { toast('This image could not be resized.'); return; }
    updateSlide({ [slot]: data, [slot + 'Alt']: '' }, '', index);
    refresh();
    toast('Image added');
  };
  image.onerror = () => { URL.revokeObjectURL(url); toast('This image could not be opened.'); };
  image.src = url;
}

function editField(event) {
  const target = event.target;
  const key = target.dataset.field;
  if (target.id === 'template-search') { renderTemplates(target.value); return; }
  if (target.id === 'outline-source') { updateOutlineSource(target.value); return; }
  if (target.id === 'deck-name') {
    commit({ ...project, name: target.value }, current, 'deck-name');
    renderHistory();
    return;
  }
  if (target === notesField) {
    if (updateSlide({ notes: target.value }, 'notes')) { renderNotes(); renderHistory(); }
    return;
  }
  if (!key || target.type === 'color') return;
  let changes = { [key]: target.value };
  if (key.startsWith('metric-') || key.startsWith('chart-')) {
    const [group, index, part] = key.split('-');
    const collection = group === 'metric' ? 'metrics' : 'chart';
    const values = Array.from({ length: group === 'metric' ? 3 : 5 }, (_, position) => ({ value: '', label: '', ...currentSlide()[collection][position] }));
    values[index][part] = target.value;
    changes = { [collection]: values };
  }
  if (updateSlide(changes, key)) afterEdit();
}

function changeSetting(event) {
  const target = event.target;
  const { deck, field: key, setting } = target.dataset;
  if (target.id === 'outline-layout') {
    const section = outline.sections[outline.selected];
    if (target.value) outline.overrides.set(section.key, target.value);
    else outline.overrides.delete(section.key);
    renderOutline();
    return;
  }
  if (target.id === 'outline-destination') {
    outline.destination = target.value;
    renderOutline();
    return;
  }
  if (target.type === 'color' && safeColor(target.value) && ['bg','ink','accent'].includes(key)) {
    updateSlide({ colors: { ...currentSlide().colors, [key]: target.value } });
    const reset = $('[data-action=reset-colors]');
    if (reset) reset.disabled = false;
    const useDeck = $('[data-action=use-deck-theme]');
    if (useDeck) useDeck.disabled = false;
    afterEdit();
  } else if (setting === 'art' && own(arts, target.value)) {
    updateSlide({ art: target.value });
    afterEdit();
  } else if (deck) {
    const value = target.value;
    let changes = { [deck]: value };
    if (deck === 'width' || deck === 'height') {
      const next = Number(value);
      if (!Number.isFinite(next) || next < 160 || next > 8000) {
        target.value = project[deck];
        toast('Enter a dimension between 160 and 8000 px.');
        return;
      }
      changes[deck] = Math.round(next);
      target.value = changes[deck];
    }
    if (deck === 'ratio' && own(dimensions, value)) [changes.width, changes.height] = dimensions[value];
    commit({ ...project, ...changes });
    dialogBody.querySelector('.size-fields').hidden = project.ratio !== 'custom';
    dialogBody.querySelector('[data-deck=width]').value = project.width;
    dialogBody.querySelector('[data-deck=height]').value = project.height;
    refresh();
  }
}

function handleAction(button) {
  const { action: name, value, index } = button.dataset;
  switch (name) {
    case 'undo': historyStep(past, future); break;
    case 'redo': historyStep(future, past); break;
    case 'design': case 'content': showPanel(name); break;
    case 'edit-body': openBodyEditor(); break;
    case 'edit-body-source': openBodyEditor('source'); break;
    case 'templates': showTemplates(); break;
    case 'document-import':
      if (studioDialog.open) studioDialog.close();
      documentImporter.open();
      break;
    case 'backgrounds': showBackgrounds(); break;
    case 'background-filter': backdropCategory = value; renderBackgrounds(); break;
    case 'choose-background':
      selectedBackdrop = value;
      renderBackgrounds();
      $('#backdrop-grid [aria-pressed=true]')?.focus({ preventScroll: true });
      break;
    case 'apply-background': applyBackground(false); break;
    case 'default-background': applyBackground(true); break;
    case 'remember-design':
      commit({ ...project, newSlideDesign: designFrom(currentSlide()) });
      renderHistory();
      toast('New slides will use this design.');
      break;
    case 'outline': showOutline(); break;
    case 'outline-example': {
      const source = $('#outline-source');
      source.value = AuraOutline.example;
      updateOutlineSource(source.value);
      source.focus({ preventScroll: true });
      break;
    }
    case 'outline-select': selectOutlineSlide(+index); break;
    case 'outline-apply': applyOutline(); break;
    case 'use-template': showTemplateChoice(templates.find(entry => entry.id === value)); break;
    case 'template-replace': installProject(fromTemplate(templates.find(entry => entry.id === value))); break;
    case 'template-append': appendTemplate(templates.find(entry => entry.id === value)); break;
    case 'blank-deck':
      openDialog('Start a blank deck', 'You can undo this to return to your current deck.', '<div class="dialog-actions">' +
        action('confirm-blank', 'Create blank deck', 'plus', 'button primary') + action('templates', 'Back to templates') + '</div>');
      break;
    case 'confirm-blank': installProject({ ...fromTemplate(), name: 'Untitled deck', slides: [newSlide()] }); break;
    case 'image': imageTarget = { targetId: currentSlide().id, slot: value || 'image' }; imageFile.click(); break;
    case 'remove-image': {
      const slot = value || 'image';
      updateSlide({ [slot]: '', [slot + 'Alt']: '' });
      refresh();
      break;
    }
    case 'deck': showDeckSettings(); break;
    case 'help': showHelp(); break;
    case 'export': showExport(); break;
    case 'download-html': exportHtml(); break;
    case 'download-project':
      download(JSON.stringify({ format: 'AuraSlide', version: 1, project }, null, 2), 'application/json', '.aura.json');
      studioDialog.close();
      toast('Project exported');
      break;
    case 'print': printDeck(); break;
    case 'import': projectFile.click(); break;
    case 'present': present(); break;
    case 'close-dialog': studioDialog.close(); break;
    case 'add': insertSlide(); break;
    case 'select': selectSlide(+index, true); break;
    case 'slide-menu': showSlideMenu(+index); break;
    case 'duplicate': studioDialog.close(); duplicateSlide(+index); break;
    case 'delete': studioDialog.close(); removeSlide(+index); break;
    case 'previous': selectSlide(current - 1); break;
    case 'next': selectSlide(current + 1); break;
    case 'organize': organizer.open(); break;
    case 'move-up': case 'move-down':
      if (studioDialog.open) studioDialog.close();
      moveSlide(+index, +index + (name === 'move-up' ? -1 : 1));
      break;
    case 'focus': toggleFocus(); break;
    case 'zoom-in': zoom = Math.min(2.5, +(zoom + .1).toFixed(1)); resizeCanvas(); break;
    case 'zoom-out': zoom = Math.max(.3, +(zoom - .1).toFixed(1)); resizeCanvas(); break;
    case 'zoom-fit': zoom = 1; resizeCanvas(); break;
    case 'notes':
      notesField.hidden = !notesField.hidden;
      button.setAttribute('aria-expanded', !notesField.hidden);
      if (!notesField.hidden) notesField.focus();
      break;
    case 'layout': case 'theme': {
      if (name === 'layout') updateSlide({ layout: value });
      else updateSlide({ theme: value, colors: {} });
      refresh();
      inspector.querySelector('[data-action="' + name + '"][data-value="' + value + '"]').focus();
      break;
    }
    case 'use-deck-theme': updateSlide({ theme: '', colors: {} }); refresh(); break;
    case 'apply-theme': {
      const theme = currentSlide().theme || project.theme;
      commit({ ...project, theme, slides: project.slides.map(slide => ({ ...slide, theme: '' })) });
      refresh();
      toast(palettes[theme].name + ' applied to deck');
      break;
    }
    case 'reset-colors': updateSlide({ colors: {} }); refresh(); break;
  }
}

for (const node of document.querySelectorAll('i[data-icon]')) node.innerHTML = icon(node.dataset.icon);
document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button && !button.disabled) handleAction(button);
});
document.addEventListener('input', editField);
document.addEventListener('change', changeSetting);
document.addEventListener('focusout', () => { typing = undefined; });
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
mount.addEventListener('dblclick', event => {
  if (event.target.closest('a')) return;
  if (event.target.closest('.slide-body')) openBodyEditor();
  else if (event.target.closest('.slide-caption')) showPanel('content', 'caption');
  else if (event.target.closest('.slide-kicker')) showPanel('content', 'label');
  else if (event.target.closest('.slide-meta')) showPanel('content', 'footer');
  else showPanel('content', 'title');
});
presentDialog.addEventListener('close', () => {
  if (presentDialog.open) return;
  cleanupPlayer?.();
  cleanupPlayer = undefined;
  presentDialog.replaceChildren();
});
imageFile.addEventListener('change', () => { loadImage(imageFile.files[0]); imageFile.value = ''; });
projectFile.addEventListener('change', async () => {
  const file = projectFile.files[0];
  projectFile.value = '';
  if (!file) return;
  if (file.size > 200 * 1024 * 1024) { toast('Choose a project under 200 MB.'); return; }
  try {
    const replacement = normalizeProject(JSON.parse(await file.text()));
    openDialog('Open project', replacement.name, '<p class="dialog-hint">You can undo this to return to your current deck.</p><div class="dialog-actions"></div>');
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'button primary';
    confirm.textContent = 'Open project';
    confirm.addEventListener('click', () => installProject(replacement), { once: true });
    dialogBody.querySelector('.dialog-actions').append(confirm);
    confirm.focus();
  } catch (error) {
    toast(error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message);
  }
});

slideList.addEventListener('dragstart', event => {
  const item = event.target.closest('[data-slide-id]');
  if (!item || event.target.closest('.thumb-more')) { event.preventDefault(); return; }
  dragId = item.dataset.slideId;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', dragId);
});
function clearDragTarget() {
  $('.drag-target')?.classList.remove('drag-target');
}
slideList.addEventListener('dragover', event => {
  const item = event.target.closest('[data-slide-id]');
  if (!dragId || !item) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  clearDragTarget();
  item.classList.add('drag-target');
});
slideList.addEventListener('drop', event => {
  const item = event.target.closest('[data-slide-id]');
  if (!dragId || !item) return;
  event.preventDefault();
  moveSlide(project.slides.findIndex(slide => slide.id === dragId), project.slides.findIndex(slide => slide.id === item.dataset.slideId));
  dragId = undefined;
  clearDragTarget();
});
slideList.addEventListener('dragend', () => { dragId = undefined; clearDragTarget(); });

document.addEventListener('keydown', event => {
  if (studioDialog.open && event.target.matches('.outline-slide-choice')) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      selectOutlineSlide(outline.selected + (event.key === 'ArrowUp' ? -1 : 1));
      event.preventDefault();
    }
    return;
  }
  if (presentDialog.open || studioDialog.open || bodyDialog.open || organizerDialog.open || documentDialog.open || event.altKey || event.isComposing) return;
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'z') {
    event.preventDefault();
    if (event.shiftKey) historyStep(future, past);
    else historyStep(past, future);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && key === 'y') {
    event.preventDefault();
    historyStep(future, past);
    return;
  }
  if (event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable],a')) return;
  switch (key) {
    case 'n': insertSlide(); break;
    case 'o': showOutline(); break;
    case 'e': openBodyEditor(); break;
    case 's': organizer.open(); break;
    case 'arrowleft': selectSlide(current - 1, slideList.contains(event.target)); break;
    case 'arrowright': selectSlide(current + 1, slideList.contains(event.target)); break;
    case 'p': present(); break;
    case 'f': toggleFocus(); break;
    case '?': showHelp(); break;
    default: return;
  }
  event.preventDefault();
});

new ResizeObserver(resizeCanvas).observe(viewport);
refresh();
if (readLargeDraft) AuraDrafts.read(storeKey).then(saved => {
  if (saved && saveRevision === 0) { restoreDraft(saved); refresh(); }
}).catch(() => {
  // Small drafts can still use local storage when IndexedDB is unavailable.
});
