/**
 * Exports any rendered A4 printable sheet DOM node into a self-contained,
 * print-ready standalone HTML file that works reliably even when an embedded
 * preview iframe blocks window.print().
 */
export function downloadStandalonePrintableHtml(params: {
  sourceElement: HTMLElement;
  filename: string;
  documentTitle: string;
  answerSheetOnly?: boolean;
}): boolean {
  const { sourceElement, filename, documentTitle, answerSheetOnly = false } = params;

  const clone = sourceElement.cloneNode(true) as HTMLElement;
  if (answerSheetOnly) {
    clone
      .querySelectorAll('.print-part-booklet, .print-part-markscheme')
      .forEach((node) => node.remove());
    clone.querySelectorAll('.print-part-omr').forEach((node) => {
      node.classList.remove('print-page-break');
    });
    // Also remove any screen-only break badges before the OMR sheet
    clone.querySelectorAll('.print-preview-divider').forEach((node) => node.remove());
  }

  // Collect active CSS rules from loaded stylesheets so Tailwind utilities & print rules match identically
  const collectedCss: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        collectedCss.push(rule.cssText);
      }
    } catch {
      // Skip cross-origin font stylesheets (re-linked below via Google Fonts)
    }
  }

  const safeTitle = documentTitle.replace(/[<>&"]/g, (ch) =>
    ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : '&quot;',
  );

  const html = `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=IBM+Plex+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>
      ${collectedCss.join('\n')}
      body {
        background: #e2e8f0;
        margin: 0;
        padding: 24px 16px 48px;
      }
      .standalone-toolbar {
        max-width: 820px;
        margin: 0 auto 20px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 14px;
        padding: 14px 18px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      }
      .standalone-toolbar button {
        background: #0284c7;
        color: #ffffff;
        border: none;
        border-radius: 10px;
        padding: 10px 18px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .standalone-toolbar button:hover {
        background: #0369a1;
      }
      .standalone-a4-root {
        max-width: 820px;
        margin: 0 auto;
        background: #ffffff;
        padding: 28px;
        border-radius: 16px;
        box-shadow: 0 8px 30px rgba(15, 23, 42, 0.08);
      }
      @media print {
        @page {
          size: A4 portrait;
          margin: 11mm 12mm;
        }
        body {
          background: #ffffff !important;
          padding: 0 !important;
        }
        .standalone-toolbar {
          display: none !important;
        }
        .standalone-a4-root {
          max-width: none !important;
          margin: 0 !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
      }
    </style>
  </head>
  <body>
    <div class="standalone-toolbar">
      <div>
        <div style="font-size:14px;font-weight:700;color:#0f172a;">${safeTitle}</div>
        <div style="font-size:12px;color:#475569;margin-top:2px;">Formatted for A4 portrait printing or Save as PDF.</div>
      </div>
      <button type="button" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <div class="standalone-a4-root">
      ${clone.innerHTML}
    </div>
  </body>
</html>`;

  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.html') ? filename : `${filename}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
