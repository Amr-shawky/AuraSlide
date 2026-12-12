'use strict';

const Aura = (() => {
  const artwork = 'assets/signal.webp';
  const slideLimit = 200;
  const palettes = {
    signal: { name: 'Signal', bg: '#141810', ink: '#f6f7e9', accent: '#d5fa73', art: 'rings', font: 'grotesk' },
    paper: { name: 'Paper', bg: '#f0ecde', ink: '#272719', accent: '#466044', art: 'paper', font: 'serif' },
    ultraviolet: { name: 'Ultraviolet', bg: '#211433', ink: '#f3eaff', accent: '#c8a2ff', art: 'flare', font: 'grotesk' },
    cobalt: { name: 'Cobalt', bg: '#121c4c', ink: '#ecf1ff', accent: '#a6baff', art: 'mesh', font: 'grotesk' },
    coral: { name: 'Coral', bg: '#ff8e72', ink: '#351b20', accent: '#601a2e', art: 'sun', font: 'serif' },
    graphite: { name: 'Graphite', bg: '#282826', ink: '#f3f1e9', accent: '#d6cebe', art: 'mesh', font: 'grotesk' },
    ceramic: { name: 'Ceramic', bg: '#f7e9e4', ink: '#36203a', accent: '#914574', art: 'sun', font: 'serif' },
    ocean: { name: 'Ocean', bg: '#0e3034', ink: '#e7fff4', accent: '#81ead5', art: 'flare', font: 'grotesk' },
    vermilion: { name: 'Vermilion', bg: '#ae2722', ink: '#fff5e8', accent: '#ffd098', art: 'rings', font: 'grotesk' },
    sand: { name: 'Sandstone', bg: '#ead8be', ink: '#35271a', accent: '#8d4e2e', art: 'paper', font: 'serif' },
  };

  const layouts = {
    cover: 'Cover', split: 'Split', quote: 'Quote', metrics: 'Metrics',
    editorial: 'Editorial', gallery: 'Gallery', manifesto: 'Statement', chart: 'Chart', blank: 'Canvas',
    document: 'Document', page: 'PDF page',
  };

  const icons = {
    undo: '<path d="M9 14 4 9l5-5M4 9h10a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5m5 5H10a5 5 0 0 0 0 10h3"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>',
    play: '<path d="m9 5 11 7-11 7z"/>',
    sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--icon-fill, #20231f)"/><circle cx="15" cy="17" r="2" fill="var(--icon-fill, #20231f)"/>',
    type: '<path d="M5 7V4h14v3m-7-3v16m-4 0h8"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    outline: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
    upload: '<path d="M12 16V4m-4 4 4-4 4 4M5 15v5h14v-5"/>',
    background: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 15 7-7m-3 11L21 5m-7 14 7-7"/>',
    bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7zm0 8h7a4 4 0 0 1 0 8H7z"/>',
    italic: '<path d="M10 4h10M4 20h10m1-16-6 16"/>',
    underline: '<path d="M6 4v7a6 6 0 0 0 12 0V4M4 21h16"/>',
    list: '<path d="M8 5h12M8 12h12M8 19h12M4 5h.01M4 12h.01M4 19h.01"/>',
    numbered: '<path d="M9 5h11M9 12h11M9 19h11M3 4h2v4m-2 4h3l-3 4h3m-3 3h3v3H3"/>',
    quote: '<path d="M9 8H5l-2 5v4h6v-5H5m14-4h-4l-2 5v4h6v-5h-4"/>',
    link: '<path d="m10 8 3-3a4 4 0 0 1 6 6l-3 3m-2 2-3 3a4 4 0 0 1-6-6l3-3m1 5 6-6"/>',
    eraser: '<path d="m4 13 9-9 7 7-9 9H8zM9 8l7 7m-5 5h9"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
    ratio: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 11V9h3m7 4v2h-3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .4c0 1.9-2.5 2.2-2.5 3.8m0 3.1h.01"/>',
    reorder: '<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    note: '<path d="M5 3h14v13l-5 5H5zM8 8h8m-8 4h8m-2 9v-5h5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    trash: '<path d="M4 7h16m-13 0 1 13h8l1-13M9 7V4h6v3m-4 4v5m2-5v5"/>',
    pen: '<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>',
    marker: '<path d="m4 16 10-10 4 4L8 20zM12 8l4 4m-11 8h14"/>',
    pointer: '<path d="m5 4 14 8-7 1-2 7z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
    folder: '<path d="M3 7h7l2 2h9v10H3z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M6 6l2 2m8 8 2 2m0-12-2 2m-8 8-2 2"/>',
  };

  const signal = [
    {
      layout: 'cover', title: 'SIGNAL /\nNOISE', label: 'AURA DESIGN STUDIO', caption: 'A field guide to clarity in an age of excess.',
      footer: 'DESIGN RESEARCH / VOL. 01', image: artwork, imageAlt: '',
      notes: 'Open with the question: what are we trying to make easier to notice?',
    },
    {
      layout: 'split', title: 'The clarity problem', label: '01 / THE CHALLENGE',
      body: '<p>Everything is asking for attention. Very little earns it.</p><p>Clarity begins when we decide what deserves the most space.</p>',
      footer: 'SIGNAL / NOISE', art: 'rings',
    },
    {
      layout: 'quote', title: 'Clarity is a design decision.', label: '02 / THE PRINCIPLE',
      caption: 'From the Aura Design Studio field notes', footer: 'SIGNAL / NOISE', theme: 'paper',
    },
    {
      layout: 'metrics', title: 'Signal in numbers', label: '03 / THE STUDY',
      body: '<p>Illustrative results from a simplified onboarding flow.</p>',
      metrics: [{ value: '2.4×', label: 'Faster first action' }, { value: '38%', label: 'Fewer choices' }, { value: '12s', label: 'Time to clarity' }],
      footer: 'SIGNAL / NOISE', theme: 'ultraviolet',
    },
    {
      layout: 'manifesto', title: 'Make it\nmatter.', label: '04 / THE TAKEAWAY',
      caption: 'Give the important things room to be understood.', footer: 'AURA DESIGN STUDIO', art: 'mesh',
    },
  ];

  const templates = [
    { id: 'signal', name: 'Signal / Noise', type: 'Editorial', theme: 'signal', slides: signal },
    { id: 'artifact', name: 'Artifact', type: 'Portfolio', theme: 'paper', layout: 'editorial', title: 'Selected\nWorks', caption: 'An index of objects, spaces, and ideas.', section: 'The material study', art: 'paper' },
    { id: 'afterimage', name: 'Afterimage', type: 'Creative', theme: 'ultraviolet', layout: 'cover', title: 'AFTER\nIMAGE', caption: 'A study of what stays with us.', section: 'Light after dark', art: 'flare' },
    { id: 'field', name: 'Field Notes', type: 'Research', theme: 'ocean', layout: 'split', title: 'Notes from\nthe field', caption: 'Observations, patterns, and questions worth keeping.', section: 'Patterns in context', art: 'mesh' },
    { id: 'blue', name: 'Blue Hour', type: 'Pitch', theme: 'cobalt', layout: 'manifesto', title: 'The next\nhorizon.', caption: 'A proposal for what comes after today.', section: 'A new vantage point', art: 'ribbons' },
    { id: 'soft', name: 'Soft Systems', type: 'Research', theme: 'ceramic', layout: 'quote', title: 'Care is a\npractice.', caption: 'A framework for designing with care.', section: 'Designing for people', art: 'sun' },
    { id: 'red', name: 'Study in Red', type: 'Creative', theme: 'vermilion', layout: 'gallery', title: 'Study\nin Red', caption: 'Form, heat, and the language of color.', section: 'Variations on a theme', art: 'sun' },
    { id: 'quiet', name: 'Quiet Hours', type: 'Portfolio', theme: 'sand', layout: 'editorial', title: 'Quiet\nHours', caption: 'An interiors portfolio in light and shadow.', section: 'Space to slow down', art: 'halftone' },
    { id: 'system', name: 'System', type: 'Technical', theme: 'ultraviolet', slides: [
      { layout: 'split', title: 'System\ninitialization', label: 'SYSTEM / LEVEL 01', body: '<p>Welcome, Player.</p><ul><li>Daily Quest: Presentation Design</li><li>Reward: Professional Output</li><li>Penalty: None</li></ul>', art: 'rings', footer: 'AURASLIDE / SYSTEM', notes: 'Introduce the mission.' },
      { layout: 'editorial', title: 'Mission\nbrief', label: 'SYSTEM / LEVEL 02', body: '<p>Connect the task to the outcome.</p><pre><code>status = "ready";</code></pre>', art: 'mesh', footer: 'AURASLIDE / SYSTEM' },
    ] },
  ];

  const dimensions = { wide: [1600, 900], classic: [1200, 900], square: [1080, 1080], portrait: [1080, 1350] };
  const transitions = { fade: 'Fade', shift: 'Slide', cut: 'None' };
  const arts = { auto: 'From theme', none: 'None', rings: 'Rings', paper: 'Paper folds', flare: 'Light trails', mesh: 'Grid', sun: 'Sunburst', ribbons: 'Ribbons', halftone: 'Halftone' };
  const defaults = {
    title: '', label: '', caption: '', footer: '', body: '', notes: '', layout: 'blank', theme: '', art: 'auto',
    image: '', imageAlt: '', image2: '', image2Alt: '', image3: '', image3Alt: '', background: '', pageImage: '',
  };
  const id = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const pad = (n) => String(n).padStart(2, '0');
  const own = (object, key) => Object.hasOwn(object, key);
  const safeColor = (text) => /^#[0-9a-f]{6}$/i.test(text);
  const safeImage = (src) => typeof src === 'string' &&
    (src === artwork || Object.values(auraBackgrounds).some(entry => entry.image === src) ||
      (src.length <= 8_000_000 && /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z0-9+/]+={0,2}$/i.test(src)));
  const safeLink = value => /^(?:https?:\/\/|mailto:)/i.test(value ?? '');

  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[name] ?? '') + '</svg>';
  }

  function cleanTemplate(html, { resolveImage, pasteFormatting = false } = {}) {
    const source = document.createElement('template');
    source.innerHTML = String(html ?? '');
    const allowed = new Set(['P','H2','H3','H4','UL','OL','LI','STRONG','EM','B','I','U','S','SMALL','BR','HR','PRE','CODE','BLOCKQUOTE','IMG','FIGURE','FIGCAPTION','TABLE','THEAD','TBODY','TR','TH','TD','DIV','SPAN','A']);
    const discard = new Set(['SCRIPT','STYLE','OBJECT','IFRAME','TEMPLATE','SVG','MATH','META','LINK','NOSCRIPT','VIDEO','AUDIO','FORM','INPUT','BUTTON','SELECT','TEXTAREA']);
    function cleanChildren(parent) {
      for (const node of [...parent.childNodes]) {
        if (node.nodeType === Node.TEXT_NODE) continue;
        if (node.nodeType !== Node.ELEMENT_NODE || discard.has(node.tagName)) { node.remove(); continue; }
        cleanChildren(node);
        if (/^(?:H1|H5|H6)$/.test(node.tagName)) {
          const heading = document.createElement(node.tagName === 'H1' ? 'h2' : 'h4');
          heading.append(...node.childNodes);
          node.replaceWith(heading);
          continue;
        }
        if (!allowed.has(node.tagName)) { node.replaceWith(...node.childNodes); continue; }
        const { src, alt, href, start, class: className } = Object.fromEntries([...node.attributes].map(attr => [attr.name, attr.value]));
        if (pasteFormatting) {
          const { fontWeight, fontStyle, textDecorationLine } = node.style;
          const plainWeight = fontWeight === 'normal' || (+fontWeight > 0 && +fontWeight < 600);
          if ((plainWeight && /^(?:B|STRONG)$/.test(node.tagName)) || (fontStyle === 'normal' && /^(?:I|EM)$/.test(node.tagName))) {
            node.replaceWith(...node.childNodes);
            continue;
          }
          const formats = [
            [fontWeight === 'bold' || +fontWeight >= 600, 'strong'],
            [fontStyle === 'italic' || fontStyle === 'oblique', 'em'],
            [textDecorationLine.includes('underline'), 'u'],
            [textDecorationLine.includes('line-through'), 's'],
          ];
          if (/^(?:SPAN|P|DIV|LI)$/.test(node.tagName) && !node.querySelector('address,blockquote,div,figure,h2,h3,h4,ol,p,pre,table,ul')) {
            for (const [active, tag] of formats) {
              if (!active) continue;
              const wrapper = document.createElement(tag);
              wrapper.append(...node.childNodes);
              node.append(wrapper);
            }
          }
        }
        for (const attr of [...node.attributes]) node.removeAttribute(attr.name);
        if (node.tagName === 'IMG') {
          if (!safeImage(src)) { node.replaceWith(document.createTextNode(alt || '')); continue; }
          node.setAttribute('src', resolveImage?.(src) || src);
          node.setAttribute('alt', alt || '');
        }
        if (node.tagName === 'A' && safeLink(href)) {
          node.setAttribute('href', href);
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener noreferrer');
        }
        if (node.tagName === 'OL' && /^\d{1,6}$/.test(start ?? '')) node.setAttribute('start', start);
        if (className === 'code-block') node.className = className;
      }
    }
    cleanChildren(source.content);
    return source;
  }

  function cleanHtml(html, resolveImage) {
    return cleanTemplate(html, { resolveImage }).innerHTML;
  }

  function cleanEditorFragment(html) {
    return document.importNode(cleanTemplate(html, { pasteFormatting: true }).content, true);
  }

  function newSlide(changes = {}) {
    return { ...defaults, colors: {}, metrics: [], chart: [], ...changes, id: id() };
  }

  function designFrom(options = {}) {
    return {
      layout: own(layouts, options.layout) && options.layout !== 'page' ? options.layout : 'blank',
      theme: own(palettes, options.theme) ? options.theme : '',
      art: own(arts, options.art) ? options.art : 'auto',
      background: own(auraBackgrounds, options.background) ? options.background : '',
      colors: Object.fromEntries(Object.entries(options.colors ?? {}).filter(([key, color]) => ['bg','ink','accent'].includes(key) && safeColor(color))),
    };
  }

  function fromTemplate(template = templates[0]) {
    const seed = template.slides ?? [
      { layout: template.layout, title: template.title, label: template.type.toUpperCase(), caption: template.caption, art: template.art, footer: template.name.toUpperCase() },
      { layout: 'split', title: template.section, label: '01 / THE IDEA', body: '<p>Introduce the central idea and give your audience one clear point to remember.</p>', footer: template.name.toUpperCase() },
      ...(template.id === 'blue' ? [{ layout: 'chart', title: 'Expansion potential', label: '02 / THE OPPORTUNITY', caption: 'Illustrative opportunity scores out of 100', chart: [
        { label: 'Existing audience', value: '35' }, { label: 'Adjacent markets', value: '63' }, { label: 'New channels', value: '82' },
      ], footer: template.name.toUpperCase() }] : []),
      { layout: 'manifesto', title: 'What comes\nnext?', label: template.id === 'blue' ? '03 / NEXT STEPS' : '02 / NEXT STEPS', caption: 'Close with a question or a clear invitation.', footer: template.name.toUpperCase() },
    ];
    return { name: template.name, theme: template.theme, ratio: 'wide', width: 1600, height: 900, transition: 'fade', newSlideDesign: designFrom(), slides: seed.map(newSlide) };
  }

  function normalizeProject(input) {
    const incoming = Array.isArray(input) ? { slides: input } : input?.project ?? input;
    if (!Array.isArray(incoming?.slides) || !incoming.slides.length || incoming.slides.length > slideLimit ||
      incoming.slides.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw new Error('Choose a project containing 1 to ' + slideLimit + ' slides.');
    }
    const legacy = incoming.config ?? input?.config ?? {};
    const bounded = (value, fallback) => Number.isFinite(+value) && +value >= 160 && +value <= 8000 ? Math.round(+value) : fallback;
    const ratio = incoming.ratio === 'custom' || own(dimensions, incoming.ratio) ? incoming.ratio : legacy.width ? 'custom' : 'wide';
    const [width, height] = dimensions[ratio] ?? [bounded(incoming.width ?? legacy.width, 1600), bounded(incoming.height ?? legacy.height, 900)];
    const text = (value, max = 20_000) => typeof value === 'string' ? value.slice(0, max) : '';
    const slides = incoming.slides.map(item => {
      const oldColors = item.content !== undefined ? { bg: legacy.bgInner, accent: legacy.accent } : {};
      const design = designFrom({ ...item, colors: { ...oldColors, ...item.colors } });
      const pageImage = safeImage(item.pageImage) ? item.pageImage : '';
      return newSlide({
        ...design,
        title: text(item.title, 300), label: text(item.label, 140), caption: text(item.caption, 500),
        footer: text(item.footer, 140), body: text(item.body ?? item.content, 8_000_000), notes: text(item.notes),
        layout: item.layout === 'page' && pageImage ? 'page' : item.content !== undefined && !own(layouts, item.layout) ? 'editorial' : design.layout,
        image: safeImage(item.image) ? item.image : '', imageAlt: text(item.imageAlt, 200),
        image2: safeImage(item.image2) ? item.image2 : '', image2Alt: text(item.image2Alt, 200),
        image3: safeImage(item.image3) ? item.image3 : '', image3Alt: text(item.image3Alt, 200),
        pageImage,
        metrics: Array.isArray(item.metrics) ? item.metrics.slice(0, 3).map(metric => ({ value: text(metric?.value, 20), label: text(metric?.label, 70) })) : [],
        chart: Array.isArray(item.chart) ? item.chart.slice(0, 5).map(bar => ({
          value: typeof bar?.value === 'number' ? String(bar.value) : text(bar?.value, 24), label: text(bar?.label, 70),
        })) : [],
      });
    });
    return {
      name: text(incoming.name, 100) || 'Untitled deck',
      theme: own(palettes, incoming.theme) ? incoming.theme : 'signal',
      transition: own(transitions, incoming.transition) ? incoming.transition : 'fade',
      ratio, width, height, newSlideDesign: designFrom(incoming.newSlideDesign ?? {}), slides,
    };
  }

  function slideTheme(slide, project) {
    const backdrop = auraBackgrounds[slide.background];
    const base = palettes[slide.theme || project.theme];
    return backdrop ? { ...base, bg: backdrop.bg, accent: backdrop.accent, ink: backdrop.ink, ...slide.colors }
      : { ...base, ...slide.colors };
  }

  function renderSlide(slide, project, index, options = {}) {
    const theme = slideTheme(slide, project);
    const backdrop = auraBackgrounds[slide.background];
    const art = slide.art === 'auto' ? (backdrop && slide.layout !== 'gallery' ? 'none' : theme.art) : slide.art;
    const resolve = src => escape(options.resolveImage?.(src) || src);
    const lineBreaks = value => escape(value).replace(/\n/g, '<br>');
    const label = slide.label ? '<div class="slide-kicker" dir="auto">' + escape(slide.label) + '</div>' : '';
    const title = slide.title ? '<h1 dir="auto">' + lineBreaks(slide.title) + '</h1>' : '';
    const caption = slide.caption ? '<p class="slide-caption" dir="auto">' + lineBreaks(slide.caption) + '</p>' : '';
    const body = slide.body ? '<div class="slide-body">' + cleanHtml(slide.body, options.resolveImage) + '</div>' : '';
    const hasImage = safeImage(slide.image);
    const artworkFor = (src, alt, pattern) => {
      const image = safeImage(src) ? '<img class="slide-art-img" draggable="false" src="' + resolve(src) + '" alt="' + escape(alt) + '">' : '';
      return '<div class="slide-art art-' + pattern + (image ? ' has-image' : '') + '">' + image + '</div>';
    };
    const artwork = artworkFor(slide.image, slide.imageAlt, art);
    const fullBleedArt = backdrop ? '' : artwork;
    const background = hasImage || (slide.art !== 'auto' && slide.art !== 'none') ? artwork : '';
    const metrics = '<div class="slide-metrics">' + slide.metrics.filter(metric => metric.value || metric.label).map(metric =>
      '<div><strong>' + escape(metric.value) + '</strong><span dir="auto">' + escape(metric.label) + '</span></div>').join('') + '</div>';
    const bars = slide.layout === 'chart' ? slide.chart.filter(bar => bar.value !== '' && Number.isFinite(+bar.value) && +bar.value >= 0) : [];
    const maxValue = Math.max(1, ...bars.map(bar => +bar.value));
    const chart = '<ul class="slide-chart" aria-label="Bar chart">' + bars.map((bar, barIndex) =>
      '<li><span dir="auto">' + escape(bar.label || 'Item ' + (barIndex + 1)) + '</span><span class="chart-track" aria-hidden="true"><span style="width:' + (100 * (+bar.value / maxValue)) +
      '%"></span></span><strong>' + escape(bar.value) + '</strong></li>').join('') + '</ul>';
    const footer = slide.footer ? '<footer class="slide-meta"><span dir="auto">' + escape(slide.footer) + '</span><span>' + pad(index + 1) + ' / ' + pad(project.slides.length) + '</span></footer>' : '';
    const treatments = {
      cover: fullBleedArt + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      split: artwork + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      quote: background + '<div class="slide-inner"><span class="quote-mark" aria-hidden="true">“</span>' + label + title + caption + body + '</div>',
      metrics: background + '<div class="slide-inner">' + label + title + caption + body + metrics + '</div>',
      editorial: artwork + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      gallery: '<div class="gallery-art">' + artwork + artworkFor(slide.image2, slide.image2Alt, 'paper') + artworkFor(slide.image3, slide.image3Alt, 'mesh') + '</div><div class="slide-inner">' + label + title + caption + body + '</div>',
      manifesto: fullBleedArt + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      chart: background + '<div class="slide-inner">' + label + title + caption + body + chart + '</div>',
      blank: background + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      document: background + '<div class="slide-inner">' + label + title + caption + body + '</div>',
      page: slide.pageImage ? '<img class="slide-pdf-page" draggable="false" src="' + resolve(slide.pageImage) + '" alt="' + escape(slide.title) + '">' : '',
    };
    const shape = project.width / project.height;
    return '<article class="aura-slide layout-' + slide.layout + ' font-' + theme.font + (shape < 1.15 ? ' tall-slide' : '') + (hasImage ? ' slide-has-image' : '') +
      '" style="--slide-ratio:' + shape + ';--slide-bg:' + theme.bg + ';--slide-ink:' + theme.ink + ';--slide-accent:' + theme.accent +
      '" aria-label="' + escape(slide.title.replace(/\n/g, ' ') || 'Slide ' + String(index + 1)) + '">' +
      (backdrop ? '<div class="slide-backdrop backdrop-' + slide.background + '" aria-hidden="true">' +
        (backdrop.image ? '<img draggable="false" src="' + resolve(backdrop.image) + '" alt="">' : '') + '</div>' : '') +
      treatments[slide.layout] + footer + '</article>';
  }

  function layoutIcon(layout) {
    const drawings = {
      cover: '<path d="M9 16h16m-16 5h11m-11 7h15"/><path class="accent-line" d="M31 31 43 11m-7 20 10-17m-19 15 9-16"/>',
      split: '<path d="M9 14h12m-12 6h9m-9 5h12"/><rect x="28" y="12" width="16" height="17" rx="2"/>',
      quote: '<path d="M17 25h20m-16 5h12"/><path class="accent-line" d="m25 13-3 5h4m7-5-3 5h4"/>',
      metrics: '<path d="M10 13h19m-19 5h13"/><path class="accent-line" d="M11 28h5m8 0h5m8 0h5"/>',
      editorial: '<path d="M9 12h16m-16 5h13m-13 6h14m-14 5h9m12-16h14m-14 5h14m-14 6h11m-11 5h12"/>',
      gallery: '<path d="M9 12h15"/><rect x="9" y="18" width="10" height="11" rx="1"/><rect x="22" y="18" width="10" height="11" rx="1"/><rect x="35" y="18" width="10" height="11" rx="1"/>',
      manifesto: '<path class="accent-line" d="M13 15h28m-22 6h16"/><path d="M19 29h16"/>',
      chart: '<path d="M13 10v21h30"/><path class="accent-line" d="M17 14h12m-12 6h21m-21 6h16"/>',
      blank: '<path d="M21 21h12m-6-6v12" stroke-dasharray="2 2"/>',
      document: '<path class="accent-line" d="M10 11h23"/><path d="M10 18h34m-34 6h34m-34 6h24"/>',
      page: '<rect x="15" y="9" width="24" height="22" rx="1"/><path d="M20 15h14m-14 5h14m-14 5h10"/>',
    };
    return '<svg class="layout-symbol" viewBox="0 0 54 40" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><rect x="1" y="2" width="52" height="36" rx="4" stroke-opacity=".48"/>' + drawings[layout] + '</svg>';
  }

  return { artwork, slideLimit, palettes, layouts, templates, dimensions, transitions, arts, escape, pad, icon, layoutIcon, own, safeColor, safeLink, cleanHtml, cleanEditorFragment, newSlide, designFrom, fromTemplate, normalizeProject, slideTheme, renderSlide };
})();
