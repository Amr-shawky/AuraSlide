'use strict';

const auraSlideStyles = `
.aura-slide, .aura-slide * { box-sizing: border-box; }
.aura-slide {
  position: relative; isolation: isolate; overflow: hidden; width: 100%; aspect-ratio: var(--slide-ratio, 1.7778);
  container-type: inline-size; background: var(--slide-bg); color: var(--slide-ink); text-align: start;
  font: 500 1rem/1.55 'Manrope', system-ui, sans-serif; user-select: text;
}
.aura-slide .slide-inner { position: absolute; z-index: 1; inset: 12% 8% 13%; display: flex; flex-direction: column; align-items: flex-start; justify-content: safe center; min-width: 0; overflow: auto; scrollbar-width: thin; }
.aura-slide .slide-inner > * { flex-shrink: 0; }
.aura-slide .slide-kicker { color: var(--slide-accent); font: 750 1.28cqw/1.2 'Manrope', sans-serif; letter-spacing: .2em; text-transform: uppercase; margin: 0 0 3.2cqw; overflow-wrap: anywhere; }
.aura-slide h1 { margin: 0; max-width: 100%; font: 700 7.1cqw/.98 'Space Grotesk', 'Arial', sans-serif; letter-spacing: -.078em; overflow-wrap: anywhere; }
.aura-slide.font-serif h1 { font-family: Georgia, 'Times New Roman', serif; font-weight: 500; letter-spacing: -.065em; }
.aura-slide .slide-caption { margin: 2.5cqw 0 0; max-width: 34ch; color: color-mix(in srgb,var(--slide-ink) 75%,var(--slide-bg)); font-size: 2.03cqw; line-height: 1.46; overflow-wrap: anywhere; }
.aura-slide .slide-body { margin-top: 1.9cqw; max-width: 100%; font-size: 2.04cqw; line-height: 1.5; overflow-wrap: anywhere; }
.aura-slide .slide-body > :first-child { margin-top: 0; }
.aura-slide .slide-body > :last-child { margin-bottom: 0; }
.aura-slide .slide-body p { margin: 0 0 .8em; }
.aura-slide .slide-body :is(h2,h3,h4) { margin: .8em 0 .35em; line-height: 1.1; letter-spacing: -.03em; }
.aura-slide .slide-body ul, .aura-slide .slide-body ol { padding-inline-start: 1.3em; }
.aura-slide .slide-body img { max-width: 100%; max-height: 25cqw; object-fit: contain; display: block; }
.aura-slide .slide-body a { color: var(--slide-accent); text-decoration: underline; }
.aura-slide .slide-body pre, .aura-slide .slide-body .code-block { padding: .6em .8em; border: 1px solid currentColor; border-radius: .35em; font-family: monospace; white-space: pre-wrap; }
.aura-slide .slide-body blockquote { margin-inline: 0; padding-inline-start: .75em; border-inline-start: .15em solid var(--slide-accent); }
.aura-slide .slide-body :is(th,td) { border: 1px solid currentColor; padding: .25em .5em; }
.aura-slide.layout-document .slide-inner { justify-content:flex-start; inset:10% 8% 9%; }
.aura-slide.layout-document .slide-kicker { margin-bottom:1.2cqw; }
.aura-slide.layout-document h1 { font-size:5.5cqw; line-height:1.04; }
.aura-slide.layout-document .slide-body { width:100%; font-size:2.05cqw; line-height:1.43; }
.aura-slide.layout-document .slide-body > :is(p,ul,ol) { margin-block:0 .65em; }
.aura-slide.layout-document .slide-body table { border-collapse:collapse; margin:0 0 .7em; font-size: .92em; }
.aura-slide.layout-document .slide-body :is(h2,h3,h4) { font-size:1.12em; }
.aura-slide.layout-document .slide-body hr { opacity:.5; }
.aura-slide .slide-meta { position: absolute; z-index: 2; inset: auto 8% 6%; display: flex; justify-content: space-between; align-items: flex-end; gap: 2cqw; padding-top: 1.25cqw; border-top: max(1px,.11cqw) solid color-mix(in srgb, var(--slide-ink) 22%, transparent); color: color-mix(in srgb,var(--slide-ink) 65%,var(--slide-bg)); font: 700 1.03cqw/1.2 'Manrope', sans-serif; letter-spacing: .18em; text-transform: uppercase; overflow-wrap: anywhere; }
.aura-slide .slide-meta > span:last-child { flex: none; }
.aura-slide .slide-art { position: absolute; inset: 0; overflow: hidden; background-size: cover; pointer-events: none; }
.aura-slide .slide-art-img { width: 100%; height: 100%; display: block; object-fit: cover; object-position: center; }
.slide-backdrop { position:absolute; inset:0; overflow:hidden; pointer-events:none; background-color:var(--slide-bg); }
.slide-backdrop img { width:100%; height:100%; display:block; object-fit:cover; object-position:center; }
.slide-backdrop:has(img)::after { content:''; position:absolute; inset:0; background:linear-gradient(90deg,color-mix(in srgb,var(--slide-bg) 76%,transparent) 0%,color-mix(in srgb,var(--slide-bg) 65%,transparent) 58%,color-mix(in srgb,var(--slide-bg) 35%,transparent)); }
.slide-backdrop.backdrop-grid { background-image:linear-gradient(90deg,var(--slide-bg),transparent),repeating-linear-gradient(90deg,#85b8ff36 0 1px,transparent 1px 4.4%),repeating-linear-gradient(#85b8ff36 0 1px,transparent 1px 8.2%); }
.slide-backdrop.backdrop-dots { background-image:linear-gradient(90deg,var(--slide-bg),transparent),radial-gradient(circle at center,#d5fa735c 0 7%,transparent 13%); background-size:100% 100%,3.2cqw 3.2cqw; }
.slide-backdrop.backdrop-dawn { background-image:radial-gradient(ellipse at 94% 22%,#e998af,transparent 59%),radial-gradient(ellipse at 92% 102%,#efaf70,transparent 61%); }
.slide-backdrop.backdrop-lagoon { background-image:linear-gradient(95deg,var(--slide-bg),transparent 86%),radial-gradient(ellipse at 100% 78%,#329d91,transparent 70%),radial-gradient(ellipse at 78% 20%,#266278,transparent 57%); }
.slide-backdrop.backdrop-waves { background-image:linear-gradient(90deg,var(--slide-bg) 16%,transparent 87%),repeating-radial-gradient(ellipse at 102% 107%,transparent 0 6%,#d9b2ff55 6.5% 6.9%,transparent 7.4% 11%); }
.slide-backdrop.backdrop-ivory { background-image:repeating-linear-gradient(45deg,#8e7c5910 0 1px,transparent 1px 4px),repeating-linear-gradient(-45deg,#fff8eb3a 0 1px,transparent 1px 4px); }
.slide-backdrop.backdrop-sunset { background-image:linear-gradient(105deg,var(--slide-bg),transparent 78%),radial-gradient(ellipse at 104% 102%,#d47d64,transparent 65%),radial-gradient(ellipse at 95% 16%,#8b435e,transparent 62%); }
.aura-slide .slide-pdf-page { position:absolute; z-index:1; inset:0; display:block; width:100%; height:100%; object-fit:contain; }
.aura-slide.layout-page:not(:has(.slide-backdrop)) { background:#131513; }
.aura-slide .slide-art.has-image { background: var(--slide-bg); }
.aura-slide .art-rings:not(.has-image) {
  background: repeating-radial-gradient(ellipse at 68% 58%, transparent 0 2.7%, color-mix(in srgb,var(--slide-accent) 56%,transparent) 3% 3.45%, transparent 3.65% 5.4%),
    radial-gradient(ellipse at 71% 55%, var(--slide-bg) 10%, color-mix(in srgb,var(--slide-accent) 16%, var(--slide-bg)) 35%, var(--slide-bg) 71%);
}
.aura-slide .art-paper:not(.has-image) {
  background: linear-gradient(133deg,transparent 37%,#0002 38%, transparent 51%),
    conic-gradient(from 204deg at 67% 32%,color-mix(in srgb,var(--slide-accent) 65%,var(--slide-bg)) 0 25%,var(--slide-bg) 25% 41%,color-mix(in srgb,var(--slide-ink) 18%,var(--slide-bg)) 41% 58%,color-mix(in srgb,var(--slide-accent) 24%,var(--slide-bg)) 58% 77%,var(--slide-bg) 77%);
}
.aura-slide .art-flare:not(.has-image) {
  background: repeating-conic-gradient(from 178deg at 83% 62%, transparent 0 8deg,color-mix(in srgb,var(--slide-accent) 75%,transparent) 8.5deg 9deg,transparent 9.5deg 14deg),
    radial-gradient(ellipse at 82% 61%,var(--slide-accent),var(--slide-bg) 51%);
}
.aura-slide .art-mesh:not(.has-image) {
  background: repeating-linear-gradient(-36deg,transparent 0 6%,color-mix(in srgb,var(--slide-accent) 33%,transparent) 6.2% 6.5%,transparent 6.7% 9%),
    repeating-linear-gradient(45deg,transparent 0 6%,color-mix(in srgb,var(--slide-accent) 27%,transparent) 6.2% 6.5%,transparent 6.7% 9%),
    radial-gradient(ellipse at 75% 67%,color-mix(in srgb,var(--slide-accent) 27%,var(--slide-bg)),var(--slide-bg) 65%);
}
.aura-slide .art-sun:not(.has-image) {
  background: radial-gradient(circle at 71% 53%, var(--slide-accent) 0 16%,transparent 16.5%),
    repeating-conic-gradient(from 12deg at 71% 53%,transparent 0 6deg,color-mix(in srgb,var(--slide-accent) 35%,transparent) 6deg 7deg,transparent 7deg 12deg),
    radial-gradient(circle at 71% 53%,color-mix(in srgb,var(--slide-accent) 20%,var(--slide-bg)),var(--slide-bg) 74%);
}
.aura-slide .art-ribbons:not(.has-image) {
  background:
    repeating-radial-gradient(ellipse at 67% 123%, transparent 0 4%, color-mix(in srgb,var(--slide-accent) 53%,transparent) 4.2% 4.5%, transparent 5.2% 7%),
    repeating-radial-gradient(ellipse at 99% -11%, transparent 0 5%, color-mix(in srgb,var(--slide-accent) 58%,transparent) 5.2% 5.6%, transparent 6.1% 9%),
    linear-gradient(125deg,var(--slide-bg) 34%,color-mix(in srgb,var(--slide-accent) 32%,var(--slide-bg)));
}
.aura-slide .art-halftone:not(.has-image) {
  background:
    radial-gradient(ellipse at 25% 31%, transparent 20%, var(--slide-bg) 74%),
    radial-gradient(circle,color-mix(in srgb,var(--slide-accent) 84%,transparent) 0 20%,transparent 24%) 0 0 / 1.25cqw 1.25cqw,
    linear-gradient(38deg,var(--slide-bg) 23%,color-mix(in srgb,var(--slide-accent) 36%,var(--slide-bg)));
}
.aura-slide.layout-cover .slide-inner { inset: 11% 40% 13% 8%; }
.aura-slide.layout-cover h1 { font-size: 13.2cqw; letter-spacing: -.09em; line-height: .88; }
.aura-slide.layout-cover .slide-kicker { display: flex; align-items: center; gap: 1.2cqw; margin-bottom: 3.6cqw; }
.aura-slide.layout-cover .slide-kicker::before { content: ''; display: block; flex: 0 0 3.4cqw; height: max(1px,.14cqw); background: currentColor; }
.aura-slide.layout-cover .slide-caption { margin-top: 3.2cqw; }
.aura-slide.layout-cover .slide-art:not(.has-image), .aura-slide.layout-manifesto .slide-art { mask-image: linear-gradient(to right,transparent 24%,#000 65%); }
.aura-slide.layout-cover .slide-art.has-image::after, .aura-slide.layout-manifesto .slide-art.has-image::after {
  content: ''; position: absolute; inset: 0; background: linear-gradient(90deg,var(--slide-bg) 0%,transparent 67%);
}
.aura-slide.layout-cover .slide-art.has-image img { object-position: 61% center; }
.aura-slide.layout-split .slide-inner { inset-inline-end: 52%; }
.aura-slide.layout-split .slide-art { inset: 13% 8% 14% 53%; border-radius: 1.1cqw; }
.aura-slide.layout-split h1 { font-size: 7.5cqw; }
.aura-slide.layout-quote .slide-inner { align-items: center; text-align: center; inset-inline: 12%; }
.aura-slide.layout-quote h1 { font-size: 9cqw; }
.aura-slide.layout-quote .slide-kicker { margin-bottom: 2cqw; }
.aura-slide .quote-mark { font: 9.8cqw/.6 Georgia,serif; color: var(--slide-accent); align-self: center; margin-bottom: .9cqw; }
.aura-slide.layout-quote .slide-art, .aura-slide.layout-metrics .slide-art, .aura-slide.layout-chart .slide-art, .aura-slide.layout-blank .slide-art { opacity: .27; }
.aura-slide.layout-metrics .slide-inner { inset-block-start: 13%; }
.aura-slide .slide-metrics { display: flex; width: 100%; margin-top: 4.2cqw; gap: 1.8cqw; }
.aura-slide .slide-metrics > div { flex: 1; min-width: 0; padding: 2.3cqw 1.8cqw; border-radius: .8cqw; border: max(1px,.12cqw) solid color-mix(in srgb,var(--slide-accent) 28%,transparent); background: color-mix(in srgb,var(--slide-accent) 8%,transparent); }
.aura-slide .slide-metrics strong { display: block; font: 700 6.5cqw/1 'Space Grotesk',sans-serif; letter-spacing: -.07em; color: var(--slide-accent); overflow-wrap: anywhere; }
.aura-slide .slide-metrics span { display: block; margin-top: .7cqw; font-size: 1.55cqw; overflow-wrap: anywhere; }
.aura-slide.layout-chart h1 { font-size: 6.5cqw; }
.aura-slide.layout-chart .slide-kicker { margin-bottom: 1.5cqw; }
.aura-slide.layout-chart .slide-caption { margin-top: 1.3cqw; max-width: 100%; }
.aura-slide .slide-chart { width: 100%; display: grid; gap: 1.15cqw; padding: 0; margin: 2.5cqw 0 0; list-style: none; font-size: 1.65cqw; }
.aura-slide .slide-chart li { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,2.5fr) minmax(0,.55fr); gap: 1.4cqw; align-items: center; }
.aura-slide .slide-chart li > span:first-child { overflow-wrap: anywhere; line-height: 1.22; }
.aura-slide .slide-chart li strong { overflow-wrap: anywhere; text-align: end; font-size: 1.75cqw; }
.aura-slide .chart-track, .aura-slide .chart-track span { display: block; height: 2.7cqw; border-radius: .28cqw; }
.aura-slide .chart-track { background: color-mix(in srgb,var(--slide-accent) 15%,transparent); }
.aura-slide .chart-track span { background: var(--slide-accent); }
.aura-slide.layout-editorial .slide-inner { inset-inline-end: 35%; }
.aura-slide.layout-editorial .slide-art { inset-inline-start: 71%; border-left: max(1px,.12cqw) solid var(--slide-accent); }
.aura-slide.layout-editorial .slide-meta { inset-inline-end: 32%; }
.aura-slide.layout-editorial h1 { font-size: 9.4cqw; }
.aura-slide.layout-gallery .slide-inner { inset: 11% 8% 54%; }
.aura-slide.layout-gallery h1 { font-size: 6.1cqw; }
.aura-slide.layout-gallery .slide-kicker { margin-bottom: 1.3cqw; }
.aura-slide.layout-gallery .slide-caption { margin-top: 1.1cqw; }
.aura-slide .gallery-art { position: absolute; inset: 49% 8% 14%; display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 1.5cqw; }
.aura-slide .gallery-art .slide-art { position: relative; border-radius: .55cqw; border: max(1px,.1cqw) solid color-mix(in srgb,var(--slide-accent) 37%,transparent); }
.aura-slide.layout-manifesto .slide-inner { inset-inline-end: 20%; }
.aura-slide.layout-manifesto h1 { font-size: 14cqw; color: var(--slide-accent); line-height: .83; }
.aura-slide.tall-slide.layout-cover .slide-inner { inset: 10% 8% 34%; }
.aura-slide.tall-slide.layout-cover .slide-art { inset: 20% 0 0; mask-image: linear-gradient(to bottom,transparent 8%,#000 46%); }
.aura-slide.tall-slide.layout-cover .slide-art.has-image img { object-position: 90% center; }
.aura-slide.tall-slide.layout-cover h1 { font-size: 17cqw; }
.aura-slide.tall-slide.layout-split .slide-inner { inset: 8% 8% 55%; }
.aura-slide.tall-slide.layout-split .slide-art { inset: 48% 8% 14%; }
.aura-slide.tall-slide.layout-split h1 { font-size: 10cqw; }
.aura-slide.tall-slide .slide-kicker { font-size: 1.75cqw; }
.aura-slide.tall-slide :is(.slide-caption,.slide-body) { font-size: 2.8cqw; }
.aura-slide.tall-slide .slide-meta { font-size: 1.4cqw; }
`;
