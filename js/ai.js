/* AI actions on a selection: reading handwriting with a vision model the user brings their own
   key for. There is no Whiteboard server: the browser calls the provider directly, and the key
   stays in this browser's storage (localStorage "wb.ai"), never in boards, files or share links.

   The model only reads what is written (and, for "Solve", writes the working). Graphs are drawn
   and answers checked locally (js/mathexpr.js), so the numbers do not depend on the model. */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});

  const PROVIDERS = {
    gemini: { name: 'Google Gemini', model: 'gemini-flash-lite-latest', keyUrl: 'https://aistudio.google.com/apikey' },
    openai: { name: 'OpenAI', model: 'gpt-5-mini', keyUrl: 'https://platform.openai.com/api-keys' },
    anthropic: { name: 'Anthropic Claude', model: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
    custom: { name: 'OpenAI-compatible', model: '', keyUrl: '' },
  };
  const KEY = 'wb.ai';
  function load() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    return { provider: PROVIDERS[c.provider] ? c.provider : 'gemini', keys: c.keys || {}, models: c.models || {}, baseUrl: c.baseUrl || '' };
  }
  let cfg = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }

  const ai = {
    PROVIDERS,
    get: () => cfg,
    set(patch) { cfg = Object.assign(cfg, patch); save(); },
    setKey(p, k) { cfg.keys[p] = k; save(); },
    setModel(p, m) { cfg.models[p] = m; save(); },
    model: (p = cfg.provider) => (cfg.models[p] || PROVIDERS[p].model || '').trim(),
    key: (p = cfg.provider) => (cfg.keys[p] || '').trim(),
    ready: () => !!(ai.key() || cfg.provider === 'custom') && !!ai.model() && (cfg.provider !== 'custom' || !!cfg.baseUrl),
    forget() { cfg.keys = {}; save(); },
  };

  /* ---- Talking to the providers ------------------------------------------ */
  const base = () => (cfg.baseUrl || '').replace(/\/+$/, '');
  async function fail(res) {
    let msg = '';
    try { const j = await res.json(); msg = (j.error && (j.error.message || j.error.type || j.error)) || j.message || ''; } catch (e) {}
    const err = new Error(typeof msg === 'string' && msg ? msg : 'HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  /* Claude models that take output_config.effort and the server-side refusal fallback. */
  const claudeNew = (m) => /^claude-(opus-5|sonnet-5|haiku-5|fable-5|opus-4-[678]|sonnet-4-6)/.test(m);
  const claudeFallback = (m) => /^claude-(opus-5-5|opus-5$|sonnet-5-5|fable-5-[12])/.test(m);

  /* Ask the model about one PNG (a data: URL). Returns the reply text. plain: a reply in plain
     text, not JSON (for LaTeX, whose backslashes JSON would mangle). */
  async function ask(system, prompt, png, signal, plain) {
    const p = cfg.provider, key = ai.key(), model = ai.model(), data = png.split(',')[1];
    if (p === 'gemini') {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/png', data } }, { text: prompt }] }],
          generationConfig: plain ? {} : { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) await fail(res);
      const j = await res.json(), cand = j.candidates && j.candidates[0];
      if (!cand || !cand.content) throw new Error((j.promptFeedback && j.promptFeedback.blockReason) || 'no answer');
      return cand.content.parts.map((q) => q.text || '').join('');
    }
    if (p === 'anthropic') {
      const body = {
        model, max_tokens: 16000, system,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data } }, { type: 'text', text: prompt }] }],
      };
      const headers = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
      if (claudeNew(model)) body.output_config = { effort: 'low' };         // reading handwriting needs little deliberation
      if (claudeFallback(model)) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
      const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers, body: JSON.stringify(body) });
      if (!res.ok) await fail(res);
      const j = await res.json();
      if (j.stop_reason === 'refusal') throw new Error('the model declined this request');
      return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    // OpenAI, and any server that speaks its chat completions API (OpenRouter, a local Ollama or LM Studio…).
    const url = p === 'openai' ? 'https://api.openai.com/v1/chat/completions' : base() + '/chat/completions';
    const body = {
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: png } }] }],
    };
    if (p === 'openai' && !plain) body.response_format = { type: 'json_object' };
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = 'Bearer ' + key;
    const res = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify(body) });
    if (!res.ok) await fail(res);
    const j = await res.json(), m = j.choices && j.choices[0] && j.choices[0].message;
    if (!m) throw new Error('no answer');
    if (m.refusal) throw new Error(m.refusal);
    return typeof m.content === 'string' ? m.content : (m.content || []).map((q) => q.text || '').join('');
  }

  /* A conversation (the study buddy, js/buddy.js): turns [{ role: 'user' | 'assistant', text }],
     oldest first, ending with the user's; `pic` (a data: URL, PNG or JPEG, or a list of them) goes
     with that last turn.
     Asks for a JSON reply where the provider can be told to. Returns the reply text. */
  ai.chat = async function (system, turns, pic, signal) {
    const p = cfg.provider, key = ai.key(), model = ai.model();
    // Strict alternation, starting with the user (Anthropic and Gemini require it).
    const list = [];
    for (const t of turns) {
      const role = t.role === 'assistant' ? 'assistant' : 'user';
      if (!list.length && role !== 'user') continue;
      if (list.length && list[list.length - 1].role === role) list[list.length - 1].text += '\n\n' + t.text;
      else list.push({ role, text: String(t.text) });
    }
    if (!list.length || list[list.length - 1].role !== 'user') throw new Error('nothing to ask');
    const pics = (Array.isArray(pic) ? pic : pic ? [pic] : []).map((u) => ({ url: u, mime: u.slice(5, u.indexOf(';')), data: u.split(',')[1] }));
    const last = list.length - 1;
    if (p === 'gemini') {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: list.map((t, i) => ({ role: t.role === 'assistant' ? 'model' : 'user',
            parts: (i === last ? pics.map((q) => ({ inline_data: { mime_type: q.mime, data: q.data } })) : []).concat([{ text: t.text }]) })),
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) await fail(res);
      const j = await res.json(), cand = j.candidates && j.candidates[0];
      if (!cand || !cand.content) throw new Error((j.promptFeedback && j.promptFeedback.blockReason) || 'no answer');
      return cand.content.parts.map((q) => q.text || '').join('');
    }
    if (p === 'anthropic') {
      const body = {
        model, max_tokens: 16000, system,
        messages: list.map((t, i) => ({ role: t.role,
          content: (i === last ? pics.map((q) => ({ type: 'image', source: { type: 'base64', media_type: q.mime, data: q.data } })) : []).concat([{ type: 'text', text: t.text }]) })),
      };
      const headers = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
      if (claudeNew(model)) body.output_config = { effort: 'medium' };      // explaining maths deserves some thought, but a chat must stay quick
      if (claudeFallback(model)) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
      const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers, body: JSON.stringify(body) });
      if (!res.ok) await fail(res);
      const j = await res.json();
      if (j.stop_reason === 'refusal') throw new Error('the model declined this request');
      return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    const url = p === 'openai' ? 'https://api.openai.com/v1/chat/completions' : base() + '/chat/completions';
    const body = {
      model,
      messages: [{ role: 'system', content: system }].concat(list.map((t, i) => ({ role: t.role,
        content: i === last && pics.length ? [{ type: 'text', text: t.text }].concat(pics.map((q) => ({ type: 'image_url', image_url: { url: q.url } }))) : t.text }))),
    };
    if (p === 'openai') body.response_format = { type: 'json_object' };
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = 'Bearer ' + key;
    const res = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify(body) });
    if (!res.ok) await fail(res);
    const j = await res.json(), m = j.choices && j.choices[0] && j.choices[0].message;
    if (!m) throw new Error('no answer');
    if (m.refusal) throw new Error(m.refusal);
    return typeof m.content === 'string' ? m.content : (m.content || []).map((q) => q.text || '').join('');
  };

  /* The models this key can use, for the model field's suggestions. */
  ai.listModels = async function () {
    const p = cfg.provider, key = ai.key();
    if (p === 'gemini') {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
      if (!res.ok) await fail(res);
      const j = await res.json();
      return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
    }
    if (p === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
      if (!res.ok) await fail(res);
      return ((await res.json()).data || []).map((m) => m.id);
    }
    const res = await fetch((p === 'openai' ? 'https://api.openai.com/v1' : base()) + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
    if (!res.ok) await fail(res);
    return ((await res.json()).data || []).map((m) => m.id).sort();
  };

  /* The first JSON object in a reply (models sometimes wrap it in a code fence or a sentence). */
  function json(text) {
    const t = String(text).replace(/```(?:json)?/gi, '');
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('the reply was not understood');
    return JSON.parse(repair(t.slice(a, b + 1)));
  }
  /* Models write LaTeX into JSON strings with single backslashes. Some of those are invalid JSON
     (\O, \(, \,), which makes the whole reply unreadable, and some are worse: valid escapes that
     quietly change the maths (\frac becomes a form feed and "rac", \times a tab and "imes", \nu a
     line break and "u"). So a backslash before a LaTeX command, or before anything JSON doesn't
     know, is taken literally; raw line breaks inside strings and trailing commas are fixed too. */
  const TEX_CMDS = new Set(('frac dfrac tfrac text textbf textit textrm times theta Theta tau tan tanh to top triangle tilde therefore ' +
    'beta bar bf big Big bigcirc binom boxed bot bullet backslash because ' +
    'nabla ne neq nu not ni neg nleq ngeq notin newline ' +
    'rho right rightarrow Rightarrow rm rangle rfloor rceil rvert ' +
    'forall flat frown').split(' '));
  function repair(s) {
    let out = '', inStr = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (!inStr) {
        if (ch === '"') inStr = true;
        else if (ch === ',') { const rest = /^\s*[}\]]/.exec(s.slice(i + 1)); if (rest) continue; }   // trailing comma
        out += ch;
        continue;
      }
      if (ch === '"') { inStr = false; out += ch; continue; }
      if (ch === '\\') {
        const c = s[i + 1] || '';
        if (c === '"' || c === '\\' || c === '/') { out += ch + c; i++; continue; }
        if (c === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) { out += s.slice(i, i + 6); i += 5; continue; }
        const word = (/^[a-zA-Z]+/.exec(s.slice(i + 1)) || [''])[0];
        if (word && (TEX_CMDS.has(word) || !'bfnrt'.includes(c))) { out += '\\\\' + word; i += word.length; continue; }
        if ('bfnrt'.includes(c) && c) { out += ch + c; i++; continue; }
        out += '\\\\';                             // \( \, \; and the like: a literal backslash
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) { out += ch === '\n' ? '\\n' : ch === '\t' ? '\\t' : ch === '\r' ? '' : ' '; continue; }
      out += ch;
    }
    return out;
  }
  ai.json = json;

  /* ---- The three actions ------------------------------------------------- */
  const SYSTEM = 'You read handwriting and hand-drawn maths from a picture of part of a whiteboard. ' +
    'Reply with one JSON object only, exactly in the shape asked for, with no explanation around it.';
  const LATEX = 'Write maths in LaTeX: \\frac{a}{b}, x^{2}, x_{1}, \\sqrt{x}, \\sqrt[3]{x}, \\cdot, \\pm, \\le, \\ge, \\ne, \\pi, \\infty, \\sin, \\log, \\int, \\sum, \\lim. ' +
    'Never use environments (no \\begin, no \\\\ line breaks, no &), \\displaystyle or \\boxed.';
  const PROMPTS = {
    tidy: 'Transcribe all the handwriting in the picture, keeping its lines in order. ' +
      'Reply as {"lines": ["…", "…"]}, one string per written line. Write ordinary words as plain text, in the language they are written in. ' +
      'Put every mathematical expression (numbers with operators, variables, equations, fractions, exponents, roots, Greek letters…) between single dollar signs, ' +
      'e.g. "Area: $A = \\pi r^{2}$"; a line that is all maths is one $…$ span. ' + LATEX +
      ' Transcribe what is written: do not correct, solve, complete or add anything. Ignore doodles and drawings that are not writing.',
    solve: 'The picture shows a handwritten maths problem: an equation, a system of equations, an inequality, or an expression to simplify or evaluate. ' +
      'Solve it and show the working the way a student would write it by hand, one short line per step. Reply as ' +
      '{"problem": LaTeX of the problem as written, "plain": the problem in calculator syntax (e.g. "2*x+3=7"; several equations separated by ";"; use * / ^ sqrt() abs() ln() log() sin() pi), ' +
      '"steps": [LaTeX of each line of working, e.g. "2x = 4"; at most 12; do not repeat the problem first; a few words in \\text{…} are fine, in the language of the handwriting], ' +
      '"answer": LaTeX of the final result, e.g. "x = 2" or "x_{1} = 1,\\; x_{2} = 3", ' +
      '"solutions": [one object per solution mapping each variable to its exact value in calculator syntax, e.g. {"x": "sqrt(2)/2"}; [] for an expression, no solution, or infinitely many]}. ' + LATEX,
    plot: 'The picture shows one or more handwritten functions to graph, e.g. "f(x) = sin(x)" or "y = x^2 - 1". ' +
      'Reply as {"functions": [{"name": the left-hand side as written, e.g. "f(x)" or "y" ("" if there is none), ' +
      '"plain": the right-hand side in calculator syntax in terms of x, e.g. "sin(x)", "x^2-1", "sqrt(x)/2", "abs(x)", "e^x", "ln(x)", "log(x)" (base 10), "pi*x"; use * between factors when unsure}]}. ' +
      'Only functions of x. If something else is written, reply {"functions": []}.',
  };
  ai.run = async function (task, png, signal) {
    return json(await ask(SYSTEM, PROMPTS[task], png, signal));
  };

  /* ---- A sheet's page as LaTeX (Export → LaTeX) ------------------------------------
     One page at a time: the picture of the page in, the body of that page in LaTeX out (the app
     writes the preamble and puts each page on a page of its own). The reply is plain text
     between two marker lines, so nothing has to survive being a JSON string. */
  const LATEX_SYSTEM = 'You turn a picture of one page of handwritten (and sometimes printed) notes into LaTeX. ' +
    'Reply with the LaTeX only, between a line %%BEGIN and a line %%END, with nothing else before or after.';
  const LATEX_PROMPT = 'The picture is one page of a sheet from a whiteboard app: notes, exercises, solutions, maths, drawings. ' +
    'Write the LaTeX body of this one page (no preamble), keeping its content, its order from top to bottom, its structure and its layout.\n' +
    'Structure: paragraphs, lists (itemize, enumerate), ' +
    'inline maths in $…$, tables (tabular), boxed results (\\boxed{…}).\n' +
    'Layout, one to one: the measurements after the picture come from the page itself: trust them over your impression of the picture. ' +
    'Write the page as its rows, in order, each as \\wbgap{G} then \\wbrow{H}{…} with that row\'s gap G and height H exactly as measured (in cm, e.g. \\wbgap{1.2cm}\\wbrow{0.9cm}{…}): ' +
    'these place each row exactly where it was. Several rows that belong together (the lines of a list or a table) may share one \\wbrow spanning them, then its height runs from the top of the first to the bottom of the last and the gaps between them are inside it. ' +
    'Inside a row: centred: {\\centering … \\par}; at the left edge: nothing before it; indented: \\hspace*{…cm} before it; at the right edge: \\hfill before it. ' +
    'Displayed maths stays where it is: \\noindent$\\displaystyle …$ (never equation*, align*, gather* or \\[…\\], which add space and centre it); centred maths inside {\\centering … \\par}. ' +
    'Size: writing keeps its size: a line of letters as {\\fontsize{S}{1.2S}\\selectfont …} with the size S measured for it (the size of maths follows the letters around it; for a row of maths alone, choose S so its letters are as tall as the written ones). ' +
    'Headings are written that way too, bold if they were underlined, never \\section.\n' +
    'Colour: writing and drawing in colour keep it, by the colour names given (wbFF3B30 and so on, already defined): \\textcolor{wbFF3B30}{…} (also around maths), and in TikZ \\draw[wbFF3B30] or \\node[text=wbFF3B30]. Plain ink is black: no colour for it.\n' +
    'Drawings (sketches, diagrams, graphs, plots, geometric figures): redraw each as vector graphics in TikZ, in its place and at its size, as the whole content of its row (\\wbrow{H}{…}, nothing before the picture): ' +
    '\\noindent\\begin{tikzpicture}[x=1cm,y=1cm] \\useasboundingbox (0,0) rectangle (W,H); with the W and H measured for it, then the drawing, in the coordinates of its strokes as measured. ' +
    'Draw it clean, the way it was meant, not the wobble of the hand: a straight line straight, a round shape as a circle or an ellipse, arrows with -{Stealth}, ' +
    'axes as arrows with their labels, a curve that is the graph of a function as \\draw[domain=…,samples=100,smooth] plot (\\x,{…}); scaled and shifted to where and how big it was drawn ' +
    '(the trigonometric functions in radians: sin(\\x r)), any other curve as \\draw plot[smooth] coordinates {…} through a few of its points. ' +
    'Letters and labels written in it: \\node at (x,y) {$…$}; where they were. Never describe a drawing in words instead.\n' +
    'Write the text in the language it is written in; transcribe faithfully, do not solve, correct, complete or add anything. Underlined or highlighted words: \\textbf{…}. ' +
    'Use only what amsmath, amssymb, xcolor and TikZ (with the libraries arrows.meta and calc) provide. Never write \\documentclass, \\usepackage, \\usetikzlibrary, ' +
    '\\begin{document}, \\end{document}, floats (figure, table), \\includegraphics, \\newpage, \\clearpage, \\label or \\ref. ' +
    'An empty page (nothing written on it): nothing between the marker lines.';
  /* layout: the page measured (see latexLayout in js/app.js), to keep things where they are. */
  ai.latexPage = async function (png, signal, layout) {
    const prompt = LATEX_PROMPT + (layout ? '\n\nMeasurements of this page:\n' + layout : '');
    const text = String(await ask(LATEX_SYSTEM, prompt, png, signal, true));
    const a = text.indexOf('%%BEGIN'), b = text.lastIndexOf('%%END');
    let tex = a >= 0 && b > a ? text.slice(a + 7, b) : text;
    tex = tex.replace(/^\s*```(?:latex|tex)?\s*\n?/i, '').replace(/\n?```\s*$/, '');
    // Whatever the model added that the page itself must not have (the app writes these around it).
    tex = tex.replace(/\\documentclass[^\n]*|\\usepackage[^\n]*|\\usetikzlibrary[^\n]*|\\begin\{document\}|\\end\{document\}|\\(?:newpage|clearpage|pagebreak)\b/g, '');
    return tex.trim();
  };

  /* The selection as a picture for the model: dark ink on white (whatever colours were used, so
     white ink on a dark board still reads), at most 1400 px on its long side. Highlighters are left out. */
  ai.picture = function (items) {
    const ink = items.filter((s) => s.tool !== 'eraser' && !s.hl).map((s) => {
      if (s.tool === 'pen' || s.tool === 'text' || s.tool === 'fill') return { ...s, color: '#111111', opacity: 1, _path: s._path, _opath: s._opath, _t: s._t };
      return s;
    });
    const b = WB.contentBounds(ink);
    if (!b) return null;
    const pad = Math.max(8, Math.max(b.w, b.h) * 0.06), box = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
    const scale = Math.min(6, 1400 / Math.max(box.w, box.h)), rendered = WB.renderToCanvas(ink, box, scale, '#ffffff');
    return rendered.canvas.toDataURL('image/png');
  };

  WB.ai = ai;
})();
