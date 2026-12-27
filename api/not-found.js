export default function handler(req, res) {
  const accept = String(req.headers.accept || '').toLowerCase();
  const rawPath = String(req.url || '')
    .split('?')[0]
    .replace(/[\u0000-\u001F\u007F`<>]/g, '')
    .slice(0, 120) || '/';

  res.setHeader('Vary', 'Accept');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Robots-Tag', 'noindex, follow');

  if (accept.includes('text/markdown')) {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.status(404).send(
      [
        '# 404 — Page Not Found | Learn Serbian With Ease (Slovo)',
        '',
        `The requested path \`${rawPath}\` does not exist on https://serbian.sarojparajuli.com.np/.`,
        '',
        '## Valid Pages & Resources',
        '- [Home — Learn Serbian With Ease](https://serbian.sarojparajuli.com.np/)',
        '- [A0-U01: The Serbian Azbuka (А–Ш)](https://serbian.sarojparajuli.com.np/unit/A0-U01)',
        '- [A0-U02: Visual False Friends](https://serbian.sarojparajuli.com.np/unit/A0-U02)',
        '- [A0-U03: Unique Cyrillic & Digraphs](https://serbian.sarojparajuli.com.np/unit/A0-U03)',
        '- [A0-U04: Sound Traps (Minimal Pairs)](https://serbian.sarojparajuli.com.np/unit/A0-U04)',
        '- [A0-U05: Script Flip & Essential Greetings](https://serbian.sarojparajuli.com.np/unit/A0-U05)',
        '- [A1-U01: Identity & Verb Biti (To Be)](https://serbian.sarojparajuli.com.np/unit/A1-U01)',
        '- [A1-U02: Grammatical Gender, Plurals & Adjectives](https://serbian.sarojparajuli.com.np/unit/A1-U02)',
        '- [A1-U03: Numbers, Prices, Days & Telling Time](https://serbian.sarojparajuli.com.np/unit/A1-U03)',
        '- [A1-U04: Present Tense Verb Classes & Negation](https://serbian.sarojparajuli.com.np/unit/A1-U04)',
        '- [A1-U05: At the Kafana, Bakery & Market](https://serbian.sarojparajuli.com.np/unit/A1-U05)',
        '- [A1-U06: Accusative Case (Direct Objects & Motion)](https://serbian.sarojparajuli.com.np/unit/A1-U06)',
        '- [A1-U07: Locative Case (Places, City & Directions)](https://serbian.sarojparajuli.com.np/unit/A1-U07)',
        '- [A1-U08: Family, Possessives & Describing People](https://serbian.sarojparajuli.com.np/unit/A1-U08)',
        '- [A1-U09: Daily Routine, Modal Verbs & Reflexives](https://serbian.sarojparajuli.com.np/unit/A1-U09)',
        '- [A1-U10: Questions, Connectors & A1 Consolidation](https://serbian.sarojparajuli.com.np/unit/A1-U10)',
        '- [A2-U01: Past Tense (Perfekat)](https://serbian.sarojparajuli.com.np/unit/A2-U01)',
        '- [A2-U02: Future Tense (Futur I)](https://serbian.sarojparajuli.com.np/unit/A2-U02)',
        '- [A2-U03: Genitive Case Core Uses](https://serbian.sarojparajuli.com.np/unit/A2-U03)',
        '- [A2-U04: Dative Case & Indirect Objects](https://serbian.sarojparajuli.com.np/unit/A2-U04)',
        '- [A2-U05: Instrumental Case](https://serbian.sarojparajuli.com.np/unit/A2-U05)',
        '- [A2-U06: Vocative Case & Direct Address](https://serbian.sarojparajuli.com.np/unit/A2-U06)',
        '- [A2-U07: Verbal Aspect Introduction](https://serbian.sarojparajuli.com.np/unit/A2-U07)',
        '- [A2-U08: Shopping, Housing & Errands](https://serbian.sarojparajuli.com.np/unit/A2-U08)',
        '- [A2-U09: Health, Pharmacy & Emergencies](https://serbian.sarojparajuli.com.np/unit/A2-U09)',
        '- [A2-U10: Travel & Directions Across Serbia](https://serbian.sarojparajuli.com.np/unit/A2-U10)',
        '- [A0–C1 Roadmap](https://serbian.sarojparajuli.com.np/roadmap)',
        '- [My Words Vocabulary Bank](https://serbian.sarojparajuli.com.np/learned)',
        '- [About Slovo](https://serbian.sarojparajuli.com.np/about)',
        '- [Contact](https://serbian.sarojparajuli.com.np/contact)',
        '- [Privacy Policy](https://serbian.sarojparajuli.com.np/privacy)',
        '- [LLMs Guide (llms.txt)](https://serbian.sarojparajuli.com.np/llms.txt)',
        '- [XML Sitemap](https://serbian.sarojparajuli.com.np/sitemap.xml)',
        '',
      ].join('\n')
    );
    return;
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(404).send(`<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, follow" />
  <title>404 — Page Not Found | Slovo</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font-family:system-ui,-apple-system,sans-serif;padding:24px}
    .card{max-width:480px;width:100%;background:#0d0d0d;border:1px solid #262626;border-radius:20px;padding:32px;text-align:center}
    .code{color:#f59e0b;font-weight:800;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;margin:0}
    h1{font-size:28px;margin:10px 0 8px}
    p{color:#b3b3b3;font-size:14px;line-height:1.6;margin:0 0 24px}
    .actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
    a.primary{background:#f59e0b;color:#000;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:12px;font-size:14px}
    a.secondary{background:#161616;color:#fff;border:1px solid #262626;font-weight:600;text-decoration:none;padding:12px 18px;border-radius:12px;font-size:14px}
    .links{margin-top:20px;font-size:12px;color:#a3a3a3}
    .links a{color:#f59e0b;text-decoration:underline;margin:0 6px}
  </style>
</head>
<body>
  <main class="card">
    <p class="code">404 · Not Found</p>
    <h1>Page not found</h1>
    <p>The page you requested does not exist on Learn Serbian With Ease (Slovo). Jump back into a Serbian lesson or explore the full roadmap.</p>
    <div class="actions">
      <a class="primary" href="/">Go to Home →</a>
      <a class="secondary" href="/unit/A0-U01">Start Azbuka (A0-U01)</a>
    </div>
    <p class="links"><a href="/roadmap">Roadmap</a> · <a href="/about">About</a> · <a href="/llms.txt">llms.txt</a> · <a href="/sitemap.xml">Sitemap</a></p>
  </main>
</body>
</html>`);
}
