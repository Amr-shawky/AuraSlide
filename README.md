# AuraSlide Studio

AuraSlide is a browser-based presentation editor. Open `index.html` directly or serve the folder with any static web server. No account, network connection, package installation, or build is required.

The opening deck, **Signal / Noise**, demonstrates five slide compositions. Open **Templates** to search nine editable starter decks. You can open one as a new project or insert its slides into your current deck.

## Import documents

Open **Import** to choose or drop a `.md`, `.markdown`, or `.pdf` file. Preview the result, then create a new deck or insert the slides after the current slide. Conversion runs in the browser and works offline.

- **Markdown** starts slides at headings and horizontal rules. You can choose which heading levels start slides. Lists, links, code fences, and tables remain editable. Long sections continue on extra slides. External images are represented by their alt text when available.
- **PDF** has two modes. **Page images** preserves each selected page’s appearance, including scans and illustrations. **Editable text** reflows selectable text and keeps image-only pages as page images. Use ranges such as `1–4, 8` to import part of a document. Choose an unlocked PDF for import.

## Editing

- Open **Outline** or press **O** to turn a plain-text or Markdown-style outline into slides. Preview the suggested layouts, change individual layouts, then insert the slides together or start a new deck. The draft text stays available during the browser tab’s session.
- Select **Edit body** above the slide canvas or press **E** to write in the visual editor. Format headings, lists, links, quotes, and code, or paste formatted text. Switch to **HTML source** for markup. Preview changes before applying them, then undo the whole edit with one step.
- Choose from ten layouts, ten themes, and seven artwork patterns. Set a deck-wide theme, customize a slide’s colors, or upload your own images.
- Open **Backgrounds** to choose from twelve full-slide images and patterns. Preview the result with the slide’s own content. **Apply to slide** changes the selected slide. **Apply & use for new slides** saves its layout, theme, background, and colors for subsequent new slides. You can also save the current design from the inspector’s **Layout** section.
- Edit the title and caption in the inspector. Add speaker notes below the canvas. The Metrics layout accepts three callouts. The Chart layout draws up to five horizontal bars from non-negative values. The Gallery layout supports three images.
- Open **Organize** in the filmstrip or press **S** to see the deck as a grid. Find slides by title, caption, or layout, then select several to move, duplicate, delete, or apply a theme in one step. Shift-click selects a range, and each batch action supports Undo and Redo. You can still drag single slides in the filmstrip.
- Change the slide format in **Deck settings**. Widescreen, classic, square, portrait, and custom dimensions are available.

AuraSlide autosaves the active deck in the current browser. Export an editable project file to keep additional copies or move a deck to a different browser. To reopen one, use **Templates → Open project**.

### Outline format

Use a blank line between plain-text slides, with each section’s title on the first line. For more control, use Markdown headings and `---` dividers to start slides. Lines beginning with `-` become bullets, `>` marks a quotation, and `Notes:` adds a line of speaker notes. Two or three values in the form `24% | Signup lift` produce metric cards.

## Presenting and sharing

- **Present** starts on the selected slide. Navigate with the arrow keys or the slide picker, set an autoplay interval, or annotate with a pen, highlighter, and laser pointer. In-app presentation keeps annotations on their respective slides until playback ends.
- **Interactive HTML** creates one offline file with slide navigation, fonts, and artwork embedded. The export dialog lets you opt in to sharing speaker notes.
- **Print / Save as PDF** opens a print layout with one slide per page at the deck’s aspect ratio.
- **Editable project** downloads a `.aura.json` file. Older AuraSlide slide arrays with `title`, `content`, and `notes` also import.

## Source

The editor, slide renderer, and presenter are plain HTML, CSS, and JavaScript. After changing a bundled image or font, run `node tools/embed-assets.mjs` to update the files used by offline HTML export. The bundled Manrope and Space Grotesk fonts ship with their licenses in `assets/`.

The visual editor bundles Squire 2.4.11 for offline use. Its browser build and MIT license are in `vendor/`. [Squire project](https://github.com/fastmail/Squire)

Document imports bundle Marked 18.4.1 and PDF.js 6.5.438. The browser builds and license files are in `vendor/`. [Marked](https://marked.js.org/) · [PDF.js](https://github.com/mozilla/pdf.js)

Four original backgrounds were created with the built-in ImageGen tool. The prompts used quiet negative space for text with a contrasting subject on the right. `assets/blue-hour.webp` uses curved cobalt architecture, `assets/paper-light.webp` uses softly lit ivory paper folds, `assets/forest-glass.webp` uses ribbed emerald glass, and `assets/ember.webp` uses warm copper light on dark terracotta fabric.

The original Signal / Noise cover is in `assets/signal.webp`. It was generated with the built-in ImageGen tool using a prompt for a wide, black composition with open space on the left and a tightly pleated chartreuse torus on the right. The slide title and caption are editable text placed over the artwork.
