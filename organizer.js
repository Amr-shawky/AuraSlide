'use strict';

function createSlideOrganizer(dialog, { getState, applySlides, openSlide, stepHistory }) {
  const { escape, icon, layouts, newSlide, pad, palettes, renderSlide, slideLimit } = Aura;
  const find = selector => dialog.querySelector(selector);
  const control = name => find('[data-organizer=' + name + ']');
  const grid = find('#organizer-grid');
  const search = find('#organizer-search');
  const theme = find('#organizer-theme');
  const feedback = find('#organizer-feedback');
  const cards = new Map();
  const selected = new Set();
  const titleOf = slide => slide.title.replace(/\s+/g, ' ').trim() || 'Untitled slide';
  const phrase = value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  let visible = [];
  let anchor;
  let dragging = false;
  let dropTarget;

  theme.innerHTML = '<option value="">Choose theme</option>' + Object.entries(palettes).map(([key, palette]) =>
    '<option value="' + key + '">' + escape(palette.name) + '</option>').join('');

  function refreshCards() {
    const { project, current } = getState();
    const ratio = project.width / project.height;
    grid.innerHTML = project.slides.map((slide, index) => {
      const id = escape(slide.id);
      const title = escape(titleOf(slide));
      const layout = escape(layouts[slide.layout]);
      const currentLabel = index === current ? ', open in editor' : '';
      return '<li class="organizer-item" data-slide-key="' + id + '">' +
        '<button type="button" class="organizer-card" data-organizer-slide="' + id + '" aria-label="Slide ' + (index + 1) + ', ' + title + ', ' + layout + currentLabel + '"></button>' +
        '<div class="organizer-card-face" inert aria-hidden="true"><div class="organizer-thumbnail"><div class="organizer-frame" style="width:' + Math.min(100, ratio * 56.25) + '%">' +
        renderSlide(slide, project, index) + '</div><span class="organizer-check">' + icon('check') + '</span></div>' +
        '<div class="organizer-card-info"><span class="organizer-slide-number">' + pad(index + 1) + '</span>' +
        '<span class="organizer-slide-title">' + title + '</span><small>' + layout + '</small></div></div></li>';
    }).join('');
    cards.clear();
    for (const item of grid.children) cards.set(item.dataset.slideKey, item);
    for (const id of selected) {
      if (!cards.has(id)) selected.delete(id);
    }
    filterCards();
  }

  function filterCards() {
    const query = phrase(search.value);
    const terms = query.split(' ').filter(Boolean);
    visible = [];
    for (const slide of getState().project.slides) {
      const description = phrase([titleOf(slide), slide.caption, slide.label, layouts[slide.layout]].join(' '));
      const visibleMatch = terms.every(term => description.includes(term));
      const item = cards.get(slide.id);
      item.hidden = !visibleMatch;
      item.draggable = !query;
      if (visibleMatch) visible.push(slide.id);
    }
    find('#organizer-empty').hidden = visible.length > 0;
    grid.hidden = !visible.length;
    const reorderTip = matchMedia('(pointer: coarse)').matches
      ? 'Tap to select. Use the arrows to move slides.'
      : 'Drag to reorder. Shift-click to select a range.';
    find('#organizer-instruction').textContent = query ? 'Clear search to reorder slides.' : reorderTip;
    updateSelection();
  }

  function updateSelection() {
    const { project, canUndo, canRedo } = getState();
    const slides = project.slides;
    const count = selected.size;
    const hiddenCount = count - visible.filter(id => selected.has(id)).length;
    const query = phrase(search.value);
    for (const [id, item] of cards) {
      item.firstElementChild.setAttribute('aria-pressed', selected.has(id));
    }
    find('#organizer-count').textContent = (query ? visible.length + ' of ' : '') + slides.length + (slides.length === 1 ? ' slide' : ' slides') +
      ' · ' + count + ' selected' + (hiddenCount ? ' · ' + hiddenCount + ' hidden by search' : '');
    control('all').disabled = !visible.some(id => !selected.has(id));
    control('clear').disabled = !count;
    control('undo').disabled = !canUndo;
    control('redo').disabled = !canRedo;
    control('earlier').disabled = Boolean(query) || !slides.some((slide, index) => index > 0 && selected.has(slide.id) && !selected.has(slides[index - 1].id));
    control('later').disabled = Boolean(query) || !slides.some((slide, index) => index < slides.length - 1 && selected.has(slide.id) && !selected.has(slides[index + 1].id));
    control('duplicate').disabled = !count || slides.length + count > slideLimit;
    control('duplicate').title = slides.length + count > slideLimit ? 'The deck can hold up to ' + slideLimit + ' slides.' : '';
    control('delete').disabled = !count || count === slides.length;
    control('delete').title = count === slides.length ? 'Keep at least one slide in the deck.' : '';
    theme.disabled = !count;
    control('theme').disabled = !count || !Object.hasOwn(palettes, theme.value);
    control('open').disabled = count !== 1;
  }

  function choose(id, range) {
    const start = visible.indexOf(anchor);
    const end = visible.indexOf(id);
    if (range && start >= 0 && end >= 0) {
      for (const key of visible.slice(Math.min(start, end), Math.max(start, end) + 1)) selected.add(key);
    } else {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      anchor = id;
    }
    updateSelection();
  }

  function changeDeck(slides, message) {
    applySlides(slides);
    refreshCards();
    feedback.textContent = message;
  }

  function moveSelection(step) {
    const slides = getState().project.slides.slice();
    if (phrase(search.value)) return;
    const order = step < 0 ? slides : slides.slice().reverse();
    for (let index = 1; index < order.length; index++) {
      if (selected.has(order[index].id) && !selected.has(order[index - 1].id)) {
        [order[index - 1], order[index]] = [order[index], order[index - 1]];
      }
    }
    changeDeck(step < 0 ? order : order.reverse(), step < 0 ? 'Selection moved earlier.' : 'Selection moved later.');
  }

  function duplicateSelection() {
    const slides = getState().project.slides.slice();
    const copies = slides.filter(slide => selected.has(slide.id)).map(slide => newSlide(slide));
    if (!copies.length || slides.length + copies.length > slideLimit) return;
    const end = slides.findLastIndex(slide => selected.has(slide.id));
    slides.splice(end + 1, 0, ...copies);
    selected.clear();
    for (const slide of copies) selected.add(slide.id);
    anchor = copies[0].id;
    changeDeck(slides, copies.length === 1 ? 'Slide duplicated.' : copies.length + ' slides duplicated.');
    cards.get(anchor)?.scrollIntoView({ block: 'nearest' });
  }

  function deleteSelection() {
    const slides = getState().project.slides.filter(slide => !selected.has(slide.id));
    if (!slides.length) return;
    const count = selected.size;
    selected.clear();
    anchor = undefined;
    changeDeck(slides, count === 1 ? 'Slide deleted. Undo is available.' : count + ' slides deleted. Undo is available.');
  }

  function applyTheme() {
    if (!Object.hasOwn(palettes, theme.value)) return;
    const slides = getState().project.slides;
    const updated = slides.map(slide => {
      if (!selected.has(slide.id) || (slide.theme === theme.value && !Object.keys(slide.colors).length)) return slide;
      return { ...slide, theme: theme.value, colors: {} };
    });
    if (updated.every((slide, index) => slide === slides[index])) return;
    changeDeck(updated, palettes[theme.value].name + ' applied to selected slides.');
  }

  function setDropTarget(item, side) {
    if (dropTarget) delete dropTarget.dataset.dropSide;
    dropTarget = item;
    if (item) item.dataset.dropSide = side;
  }

  function sideOf(item, clientX) {
    const rect = item.getBoundingClientRect();
    return clientX < rect.left + rect.width / 2 ? 'before' : 'after';
  }

  function clearDrag() {
    dragging = false;
    setDropTarget();
  }

  grid.addEventListener('dragstart', event => {
    const item = event.target.closest('[data-slide-key]');
    if (!item || phrase(search.value)) { event.preventDefault(); return; }
    const id = item.dataset.slideKey;
    if (!selected.has(id)) {
      selected.clear();
      selected.add(id);
      anchor = id;
      updateSelection();
    }
    dragging = true;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  });

  grid.addEventListener('dragover', event => {
    const item = event.target.closest('[data-slide-key]');
    if (!dragging || !item || selected.has(item.dataset.slideKey)) { setDropTarget(); return; }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropTarget(item, sideOf(item, event.clientX));
  });

  grid.addEventListener('drop', event => {
    const item = event.target.closest('[data-slide-key]');
    if (!dragging || !item || selected.has(item.dataset.slideKey)) { clearDrag(); return; }
    event.preventDefault();
    const slides = getState().project.slides;
    const remaining = slides.filter(slide => !selected.has(slide.id));
    const moving = slides.filter(slide => selected.has(slide.id));
    const index = remaining.findIndex(slide => slide.id === item.dataset.slideKey) + (sideOf(item, event.clientX) === 'after' ? 1 : 0);
    remaining.splice(index, 0, ...moving);
    clearDrag();
    if (remaining.some((slide, position) => slide !== slides[position])) changeDeck(remaining, 'Slide order updated.');
  });

  grid.addEventListener('dragleave', event => { if (!grid.contains(event.relatedTarget)) setDropTarget(); });
  grid.addEventListener('dragend', clearDrag);
  search.addEventListener('input', () => { clearDrag(); filterCards(); grid.scrollTop = 0; });
  theme.addEventListener('change', updateSelection);

  function jumpTo(id) {
    dialog.close();
    openSlide(id);
  }

  function history(direction) {
    stepHistory(direction);
    refreshCards();
    feedback.textContent = direction === 'undo' ? 'Change undone.' : 'Change reapplied.';
  }

  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.organizerSlide) choose(button.dataset.organizerSlide, event.shiftKey);
    switch (button.dataset.organizer) {
      case 'close': dialog.close(); break;
      case 'all': for (const id of visible) selected.add(id); updateSelection(); break;
      case 'clear': selected.clear(); anchor = undefined; updateSelection(); break;
      case 'earlier': moveSelection(-1); break;
      case 'later': moveSelection(1); break;
      case 'undo': history('undo'); break;
      case 'redo': history('redo'); break;
      case 'duplicate': duplicateSelection(); break;
      case 'delete': deleteSelection(); break;
      case 'theme': applyTheme(); break;
      case 'open': jumpTo(selected.values().next().value); break;
    }
  });

  grid.addEventListener('dblclick', event => {
    const button = event.target.closest('[data-organizer-slide]');
    if (button) jumpTo(button.dataset.organizerSlide);
  });

  dialog.addEventListener('keydown', event => {
    if (event.target.closest('input,select')) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'a') {
      for (const id of visible) selected.add(id);
      updateSelection();
      event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
      const name = key === 'y' || event.shiftKey ? 'redo' : 'undo';
      if (!control(name).disabled) history(name);
      event.preventDefault();
      return;
    }
    const id = event.target.dataset.organizerSlide;
    if (!id) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const position = visible.indexOf(id);
    const targets = {
      arrowleft: position - 1, arrowright: position + 1, arrowup: position - columns,
      arrowdown: position + columns, home: 0, end: visible.length - 1,
    };
    const next = visible[targets[key]];
    if (!next) return;
    event.preventDefault();
    if (event.shiftKey) choose(next, true);
    cards.get(next).firstElementChild.focus();
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    clearDrag();
    grid.replaceChildren();
    cards.clear();
  });

  return {
    open() {
      const { project, current } = getState();
      search.value = theme.value = feedback.textContent = '';
      anchor = project.slides[current].id;
      selected.clear();
      selected.add(anchor);
      refreshCards();
      dialog.showModal();
      const active = cards.get(anchor).firstElementChild;
      active.focus({ preventScroll: true });
      active.scrollIntoView({ block: 'nearest' });
    },
  };
}
