'use strict';

const presenterStyles = `
.present-dialog{width:100vw;height:100dvh;max-width:none;max-height:none;border:0;margin:0;padding:0;background:#0c100d;color:#f1f2e8}
.aura-player,.aura-player *{box-sizing:border-box}
.aura-player{height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:#10130f;color:#ebefe5;font:700 12px/1.4 Manrope,system-ui,sans-serif}
.player-top,.player-controls{display:flex;align-items:center;gap:7px;background:#191f17;padding:8px 14px;border-bottom:1px solid #363e30}
.player-top strong{font:700 15px "Space Grotesk",sans-serif;margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.player-top button,.player-controls button,.player-top select,.player-controls select{font:inherit;color:inherit;background:#252e24;border:1px solid #3e4c3b;border-radius:6px;min-height:34px;padding:0 9px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.player-top button:hover,.player-controls button:hover{background:#344331}
.player-controls button:disabled{opacity:.4;cursor:default}
.player-controls button[aria-pressed=true]{color:#d5fa73;border-color:#d5fa73}
.aura-player svg{width:16px;height:16px;flex:none}
.aura-player button:focus-visible,.aura-player select:focus-visible{outline:2px solid #d5fa73;outline-offset:2px}
.player-viewport{display:grid;place-items:center;min-height:0;min-width:0;overflow:hidden;position:relative;padding:15px}
.player-frame{position:relative;max-width:100%;isolation:isolate;box-shadow:0 0 0 1px #434e3b}
.player-frame .aura-slide.in-fade{animation:aura-fade .24s ease-out}
.player-frame .aura-slide.in-shift{animation:aura-shift .24s ease-out}
.player-ink,.player-track{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}
.player-frame[data-tool] .player-track{pointer-events:auto;cursor:crosshair;touch-action:none}
.player-laser{position:absolute;width:12px;height:12px;transform:translate(-50%,-50%);background:#ff6758;border-radius:50%;box-shadow:0 0 8px 4px #ff6758a3;pointer-events:none;z-index:4}
.player-controls{border-top:1px solid #363e30;border-bottom:0;flex-wrap:wrap}
.player-controls .player-index{min-width:49px;text-align:center}
.player-controls .player-divider{width:1px;height:22px;background:#3c4639;margin:0 2px}
.player-notes{position:absolute;bottom:14px;right:14px;width:min(320px,calc(100% - 28px));max-height:34%;overflow:auto;background:#20291fef;padding:13px 15px;border:1px solid #576b50;border-radius:8px;z-index:5;font-weight:600;white-space:pre-wrap;overflow-wrap:anywhere}
.player-controls .player-color{width:32px;height:32px;border:1px solid #414e3c;border-radius:5px;background:#232e22;padding:3px;cursor:pointer}
.player-progress{position:absolute;z-index:5;bottom:0;left:0;height:2px;background:#d5fa73}
.aura-player [hidden]{display:none!important}
.standalone{margin:0;background:#10130f}
@keyframes aura-fade{from{opacity:0}to{opacity:1}}
@keyframes aura-shift{from{opacity:0;transform:translateX(2%)}to{opacity:1;transform:translateX(0)}}
@media(max-width:600px){.player-top,.player-controls{padding:6px 8px;gap:4px}.player-controls button span,.player-top button span{display:none}.player-top select{max-width:125px}.player-viewport{padding:5px}}
@media(prefers-reduced-motion:reduce){.player-frame .aura-slide{animation:none!important}}
`;

function startAuraPlayer(host, data, onClose) {
  const { slides, icons, ratio, title, transition, hasNotes } = data;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const button = (action, symbol, label, visible = false) => '<button type="button" data-player="' + action + '" title="' + label + '" aria-label="' + label + '">' + icons[symbol] + (visible ? '<span>' + label + '</span>' : '') + '</button>';
  const options = slides.map((slide, index) => '<option value="' + index + '">' + (index + 1) + '. ' + escape(slide.title || 'Untitled slide') + '</option>').join('');
  host.innerHTML =
    '<div class="aura-player"><header class="player-top"><strong>' + escape(title) + '</strong>' +
    '<select class="player-picker" aria-label="Jump to slide">' + options + '</select>' +
    button('fullscreen', 'expand', 'Fullscreen') + (onClose ? button('close', 'close', 'Exit presentation') : '') + '</header>' +
    '<main class="player-viewport"><div class="player-frame"><div class="player-slide"></div><canvas class="player-ink" aria-hidden="true"></canvas>' +
    '<div class="player-track" aria-hidden="true"></div><div class="player-laser" hidden></div></div>' +
    (hasNotes ? '<aside class="player-notes" aria-label="Speaker notes" hidden></aside>' : '') +
    '<div class="player-progress" role="progressbar" aria-label="Slide progress" aria-valuemin="1" aria-valuemax="' + slides.length + '"></div></main>' +
    '<nav class="player-controls" aria-label="Presentation controls">' +
    button('previous', 'left', 'Previous slide') + '<span class="player-index" aria-live="polite"></span>' + button('next', 'right', 'Next slide') +
    '<span class="player-divider"></span>' + button('pen', 'pen', 'Pen') + button('marker', 'marker', 'Highlighter') + button('laser', 'pointer', 'Laser pointer') +
    '<input class="player-color" type="color" aria-label="Annotation color" value="#d5fa73">' + button('clear', 'trash', 'Clear annotations') +
    '<span class="player-divider"></span>' + (hasNotes ? button('notes', 'note', 'Notes', true) : '') +
    '<select class="player-duration" aria-label="Autoplay interval"><option value="0">Manual</option><option value="5">Every 5s</option>' +
    '<option value="10">Every 10s</option><option value="20">Every 20s</option></select></nav></div>';
  const player = host.querySelector('.aura-player');
  const find = (selector) => player.querySelector(selector);
  const control = (name) => find('[data-player="' + name + '"]');
  const viewport = find('.player-viewport');
  const frame = find('.player-frame');
  const slideMount = find('.player-slide');
  const picker = find('.player-picker');
  const canvas = find('.player-ink');
  const track = find('.player-track');
  const laser = find('.player-laser');
  const notes = find('.player-notes');
  const color = find('.player-color');
  const duration = find('.player-duration');
  const context = canvas.getContext('2d');
  const annotations = slides.map(() => []);
  const events = new AbortController();
  const listen = (target, type, callback) => target.addEventListener(type, callback, { signal: events.signal });
  let current = Math.min(Math.max(data.start ?? 0, 0), slides.length - 1);
  let tool = '';
  let activeStroke;
  let pointerId;
  let swipe;
  let advanceTimer;

  function drawAnnotations() {
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    for (const stroke of annotations[current]) {
      const [start] = stroke.points;
      context.beginPath();
      context.strokeStyle = stroke.color;
      context.globalAlpha = stroke.kind === 'marker' ? .28 : 1;
      context.lineWidth = Math.max(2, width * (stroke.kind === 'marker' ? .017 : .004));
      context.lineJoin = context.lineCap = 'round';
      context.moveTo(start[0] * width, start[1] * height);
      for (const [x, y] of stroke.points.slice(1)) context.lineTo(x * width, y * height);
      if (stroke.points.length === 1) context.lineTo(start[0] * width + .01, start[1] * height + .01);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function resize() {
    const style = getComputedStyle(viewport);
    const availableWidth = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availableHeight = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const width = Math.max(1, Math.min(availableWidth, availableHeight * ratio));
    frame.style.width = width + 'px';
    canvas.width = Math.max(1, Math.round(width * devicePixelRatio));
    canvas.height = Math.max(1, Math.round(width / ratio * devicePixelRatio));
    drawAnnotations();
  }

  function schedule() {
    clearTimeout(advanceTimer);
    if (+duration.value > 0 && current < slides.length - 1) {
      advanceTimer = setTimeout(() => navigate(current + 1), +duration.value * 1000);
    } else if (current === slides.length - 1) {
      duration.value = '0';
    }
  }

  function navigate(index) {
    if (index < 0 || index >= slides.length) return;
    current = index;
    activeStroke = undefined;
    pointerId = undefined;
    laser.hidden = true;
    slideMount.innerHTML = slides[index].html;
    slideMount.firstElementChild.classList.add('in-' + transition);
    picker.value = index;
    control('previous').disabled = index === 0;
    control('next').disabled = index === slides.length - 1;
    find('.player-index').textContent = (index + 1) + ' / ' + slides.length;
    const progress = find('.player-progress');
    progress.style.width = ((index + 1) / slides.length * 100) + '%';
    progress.setAttribute('aria-valuenow', index + 1);
    if (notes) notes.textContent = slides[index].notes || 'No notes for this slide.';
    drawAnnotations();
    schedule();
  }

  function setTool(value) {
    tool = tool === value ? '' : value;
    if (tool) frame.dataset.tool = tool;
    else delete frame.dataset.tool;
    for (const name of ['pen', 'marker', 'laser']) control(name).setAttribute('aria-pressed', tool === name);
    activeStroke = undefined;
    pointerId = undefined;
    laser.hidden = true;
  }

  function point(event) {
    const rect = track.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await host.requestFullscreen();
    } catch {
      control('fullscreen').disabled = true;
      control('fullscreen').title = 'Fullscreen is unavailable';
    }
  }

  listen(player, 'click', event => {
    switch (event.target.closest('[data-player]')?.dataset.player) {
      case 'previous': navigate(current - 1); break;
      case 'next': navigate(current + 1); break;
      case 'pen': setTool('pen'); break;
      case 'marker': setTool('marker'); break;
      case 'laser': setTool('laser'); break;
      case 'clear': annotations[current].length = 0; activeStroke = undefined; drawAnnotations(); break;
      case 'notes': notes.hidden = !notes.hidden; control('notes').setAttribute('aria-pressed', !notes.hidden); break;
      case 'fullscreen': fullscreen(); break;
      case 'close': onClose(); break;
    }
  });
  listen(picker, 'change', () => navigate(+picker.value));
  listen(duration, 'change', schedule);
  listen(track, 'pointerdown', event => {
    if (!tool || pointerId !== undefined) return;
    if (tool === 'laser') { moveLaser(event); return; }
    if (event.button !== 0) return;
    track.setPointerCapture(event.pointerId);
    pointerId = event.pointerId;
    activeStroke = { color: color.value, kind: tool, points: [point(event)] };
    annotations[current].push(activeStroke);
    drawAnnotations();
  });
  function moveLaser(event) {
    const [x, y] = point(event);
    laser.style.left = x * 100 + '%';
    laser.style.top = y * 100 + '%';
    laser.hidden = false;
  }
  listen(track, 'pointermove', event => {
    if (tool === 'laser') moveLaser(event);
    if (!activeStroke || pointerId !== event.pointerId) return;
    activeStroke.points.push(point(event));
    drawAnnotations();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    listen(track, type, event => {
      if (pointerId === event.pointerId) { activeStroke = undefined; pointerId = undefined; }
      if (event.pointerType === 'touch') laser.hidden = true;
    });
  }
  listen(track, 'pointerleave', () => { laser.hidden = true; });
  listen(viewport, 'touchstart', event => { swipe = !tool && event.touches.length === 1 ? event.touches[0].clientX : undefined; });
  listen(viewport, 'touchend', event => {
    if (swipe === undefined || tool) return;
    const distance = event.changedTouches[0].clientX - swipe;
    swipe = undefined;
    if (Math.abs(distance) > 65) navigate(current + (distance < 0 ? 1 : -1));
  });
  listen(document, 'keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target.closest('input,select,textarea') ||
      (event.key === ' ' && event.target.closest('button,a'))) return;
    switch (event.key) {
      case 'ArrowRight': case 'PageDown': case ' ': navigate(current + 1); break;
      case 'ArrowLeft': case 'PageUp': navigate(current - 1); break;
      case 'Home': navigate(0); break;
      case 'End': navigate(slides.length - 1); break;
      case 'f': fullscreen(); break;
      case 'Escape': if (!onClose || document.fullscreenElement) return; onClose(); break;
      default: return;
    }
    event.preventDefault();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  navigate(current);
  resize();
  control('next').focus();
  return () => {
    clearTimeout(advanceTimer);
    observer.disconnect();
    events.abort();
    if (document.fullscreenElement === host) document.exitFullscreen().catch(() => {});
  };
}
