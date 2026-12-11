'use strict';

const AuraOutline = (() => {
  const { escape } = Aura;
  const maxLength = 18_000;
  const heading = /^#{1,6}\s+(.+)$/;
  const divider = /^-{3,}$/;
  const note = /^notes?\s*:\s*(.*)$/i;
  const quote = /^>\s*(\S.*)$/;
  const bullet = /^[-*•]\s+(\S.*)$/;
  const numbered = /^(\d{1,5})[.)]\s+(\S.*)$/;
  const measurement = /^([+-]?(?:[$€£])?\d[\d.,]*(?:\s?[%×xXkKmMbB])?)\s+\|\s+(.+)$/;

  const example = [
    '# A simpler onboarding',
    'Help new customers reach their first win sooner.',
    'Notes: Open with the task every new customer is trying to finish.',
    '',
    '# What gets in the way',
    '- Too many choices on the first screen',
    '- No clear path to a completed setup',
    '- Feedback arrives too late',
    '',
    '# What success looks like',
    '24% | More completed setups',
    '8% | Fewer support requests',
    '',
    '# The design principle',
    '> Give people one clear next step.',
  ].join('\n');

  function classify(line) {
    const unordered = bullet.exec(line);
    if (unordered) return { kind: 'ul', text: unordered[1] };
    const ordered = numbered.exec(line);
    if (ordered) return { kind: 'ol', text: ordered[2] };
    const quotation = quote.exec(line);
    if (quotation) return { kind: 'blockquote', text: quotation[1] };
    return { kind: 'p', text: line };
  }

  function bodyHtml(lines) {
    const blocks = [];
    let block;
    for (const line of lines) {
      if (!line) {
        block = undefined;
        continue;
      }
      const { kind, text } = classify(line);
      if (!block || block.kind !== kind) {
        block = { kind, lines: [] };
        blocks.push(block);
      }
      block.lines.push(escape(text));
    }
    return blocks.map(({ kind, lines }) => {
      const content = kind === 'ul' || kind === 'ol'
        ? lines.map(line => '<li>' + line + '</li>').join('')
        : lines.join(kind === 'blockquote' ? '<br>' : ' ');
      return '<' + kind + '>' + content + '</' + kind + '>';
    }).join('\n');
  }

  function readSection(section, index) {
    const notes = [];
    const lines = [];
    for (const line of section.lines) {
      const noteMatch = note.exec(line);
      if (noteMatch) notes.push(noteMatch[1]);
      else lines.push(line);
    }
    while (lines.at(0) === '') lines.shift();
    while (lines.at(-1) === '') lines.pop();

    let title = section.title;
    if (!title && lines.length && classify(lines[0]).kind === 'p' && !measurement.test(lines[0])) title = lines.shift();
    if (title.length > 300) {
      lines.unshift(title.slice(300).trim());
      title = title.slice(0, 300).trimEnd();
    }
    const content = lines.filter(Boolean);
    const metricEntries = content.map(line => measurement.exec(line)).filter(Boolean);
    const metrics = metricEntries.length >= 2 && metricEntries.length <= 3 && metricEntries.every(match => match[1].length <= 20 && match[2].length <= 70)
      ? metricEntries.map(match => ({ value: match[1], label: match[2] }))
      : [];
    const quotation = content.length && content.every(line => quote.test(line)) ? content.map(line => quote.exec(line)[1]).join('\n') : '';
    const caption = content.length === 1 && classify(content[0]).kind === 'p' && content[0].length <= 120 ? content[0] : '';
    let layout = 'editorial';
    if (metrics.length) layout = 'metrics';
    else if (quotation && quotation.length <= 190) layout = 'quote';
    else if (index === 0 && title && title.length <= 54 && (!content.length || caption)) layout = 'cover';
    else if (title && title.length <= 65 && content.length <= 5 && content.join(' ').length <= 270) layout = 'split';

    return { title, notes: notes.join('\n').trim(), lines, metrics, quotation, caption, layout };
  }

  function parse(source) {
    const lines = source.split(/\r\n?|\n/).map(line => line.trim());
    const explicitSections = lines.some(line => heading.test(line) || divider.test(line));
    const sections = [];
    let section = { title: '', lines: [] };

    function finishSection() {
      if (section.title || section.lines.some(Boolean)) sections.push(section);
      section = { title: '', lines: [] };
    }

    for (const line of lines) {
      const match = heading.exec(line);
      if (match) {
        finishSection();
        section.title = match[1].replace(/\s+#+$/, '').trim();
      } else if (divider.test(line) || (!explicitSections && !line)) {
        finishSection();
      } else {
        section.lines.push(line);
      }
    }
    finishSection();

    const occurrences = new Map();
    return sections.map((item, index) => {
      const section = readSection(item, index);
      const identity = section.title || section.quotation || section.lines.find(Boolean) || '';
      const occurrence = occurrences.get(identity) ?? 0;
      occurrences.set(identity, occurrence + 1);
      return { ...section, key: JSON.stringify([identity, occurrence]) };
    });
  }

  function build(section, layout = section.layout) {
    const { title, notes, metrics, quotation, caption, lines } = section;
    const slide = { layout, title: title || 'Untitled slide', notes, body: '', caption: '', metrics: [] };

    if (layout === 'quote' && quotation && quotation.length <= 300) {
      return { ...slide, title: quotation, caption: title };
    }
    if (layout === 'metrics' && metrics.length) {
      return { ...slide, metrics, body: bodyHtml(lines.filter(line => !measurement.test(line))) };
    }
    if (layout === 'cover' && caption) {
      return { ...slide, caption };
    }
    return { ...slide, body: bodyHtml(lines) };
  }

  return { maxLength, example, parse, build };
})();
