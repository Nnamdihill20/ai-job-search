/*
 * app.js - Language Creator AI user interface.
 * Views: home, designer (11 stages), generate, playground, manuals.
 * State is saved in localStorage so a design survives page reloads.
 */
(function () {
  "use strict";

  const STORE_KEY = "language-creator-ai.v1";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const stripTags = (s) => String(s).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

  // ------------------------------------------------------------------ state
  const freshState = () => ({
    langName: "",
    extension: "",
    impl: "python",
    choices: {},   // "stageId.decisionKey" -> option value | "custom"
    custom: {},    // config key -> custom text (let, show, func, end, try, catch, comment)
    answers: {},   // "stageId.index" -> text
    current: 0,
    code: null,
  });
  let state = freshState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved && typeof saved === "object") state = Object.assign(freshState(), saved);
  } catch (e) { /* storage unavailable - start fresh */ }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };

  const customKeys = (d) => (Array.isArray(d.custom) ? d.custom : d.custom === "trycatch" ? ["try", "catch"] : d.custom ? [d.custom] : []);
  const choiceKey = (stage, d) => `${stage.id}.${d.key}`;
  const chosenOption = (stage, d) => {
    const v = state.choices[choiceKey(stage, d)];
    if (v === "custom") return null;
    return d.options.find((o) => o.value === v) || null;
  };

  function slugify(name) {
    const s = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    return s || "mylang";
  }
  function langName() { return (state.langName || "").trim() || "MyLang"; }
  function extension() {
    let e = (state.extension || "").trim();
    if (!e) e = "." + slugify(langName()).replace(/_/g, "").slice(0, 4);
    if (!e.startsWith(".")) e = "." + e;
    return e.replace(/[^.a-z0-9]/gi, "").toLowerCase() || ".src";
  }

  /** Build the language configuration from every decision. */
  function getConfig() {
    const cfg = {
      name: langName(),
      extension: extension(),
      keywords: Object.assign({}, Ember.DEFAULT_CONFIG.keywords),
      comment: Ember.DEFAULT_CONFIG.comment,
      intDivision: true,
    };
    const apply = (patch) => {
      for (const [k, v] of Object.entries(patch || {})) {
        if (k === "comment") cfg.comment = v;
        else if (k === "intDivision") cfg.intDivision = v;
        else cfg.keywords[k] = v;
      }
    };
    for (const stage of STAGES) {
      for (const d of stage.decisions) {
        const v = state.choices[choiceKey(stage, d)];
        if (v === "custom") {
          const patch = {};
          for (const k of customKeys(d)) {
            const txt = (state.custom[k] || "").trim();
            if (txt) patch[k] = txt;
          }
          apply(Object.assign({}, (d.options[0] || {}).config, patch));
        } else {
          apply((chosenOption(stage, d) || d.options[0]).config);
        }
      }
    }
    return cfg;
  }

  /** Problems that would make the generated language unusable. */
  function validateConfig(cfg) {
    const problems = [];
    const seen = {};
    const reserved = new Set(Ember.FIXED_KEYWORDS.concat(Ember.BUILTIN_NAMES));
    for (const [canon, word] of Object.entries(cfg.keywords)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(word)) problems.push(`Keyword for "${canon}" ("${word}") must be a single word of letters, digits or _ and start with a letter.`);
      else if (reserved.has(word) && word !== canon) problems.push(`"${word}" is already used by the language (fixed keyword or built-in) and cannot be the "${canon}" keyword.`);
      if (seen[word]) problems.push(`"${word}" is used for both "${seen[word]}" and "${canon}" - keywords must be different.`);
      seen[word] = canon;
    }
    const ops = ["+", "-", "*", "/", "%", "<", ">", "=", "!", "(", ")", "[", "]", ",", ";", "==", "!=", "<=", ">=", "&&", "||", '"'];
    if (!cfg.comment || /[A-Za-z0-9_\s"]/.test(cfg.comment) || ops.includes(cfg.comment)) {
      problems.push(`Comment marker "${cfg.comment}" is invalid: use symbols that are not an operator (for example #, // or ;;).`);
    }
    return problems;
  }

  function stageComplete(i) {
    const stage = STAGES[i];
    return stage.decisions.every((d) => state.choices[choiceKey(stage, d)]);
  }
  const completedCount = () => STAGES.filter((_, i) => stageComplete(i)).length;
  const answeredCount = () => Object.values(state.answers).filter((a) => a && a.trim()).length;

  // ------------------------------------------------------------------ programs in the user's syntax
  function calculatorProgram(cfg) {
    const k = cfg.keywords, c = cfg.comment;
    return `${c} Arithmetic Calculator - written in ${cfg.name}
${c} Declares two integers and shows the four basic operations.

${k.let} number1 = 20
${k.let} number2 = 5

${k.show} "Addition:", number1 + number2
${k.show} "Subtraction:", number1 - number2
${k.show} "Multiplication:", number1 * number2
${k.show} "Division:", number1 / number2
`;
  }
  function divisionByZeroProgram(cfg) {
    const k = cfg.keywords, c = cfg.comment;
    return `${c} Division by zero - handled and unhandled (${cfg.name})
${k.let} number1 = 20
${k.let} number2 = 0

${c} 1) Handled: the error is caught and a friendly message is shown
${k.try}
    ${k.show} "Division:", number1 / number2
${k.catch} err
    ${k.show} "Caught an error ->", err
${k.end}

${c} 2) A function that validates its input and throws its own error
${k.func} safe_divide(a, b)
    if b == 0 then
        throw "safe_divide: the divisor must not be zero"
    ${k.end}
    return a / b
${k.end}

${k.try}
    ${k.show} safe_divide(number1, number2)
${k.catch} problem
    ${k.show} "Caught an error ->", problem
${k.end}

${c} 3) Unhandled: the program stops with an error report and line number
${k.show} "Now dividing without protection..."
${k.show} "Division:", number1 / number2
${k.show} "This line is never reached"
`;
  }
  function tourProgram(cfg) {
    const k = cfg.keywords, c = cfg.comment;
    return `${c} A quick tour of ${cfg.name}
${k.let} name = "${cfg.name}"
${k.let} scores = [90, 85, 77]
push(scores, 100)

${k.func} average(list)
    ${k.let} total = 0
    for i in 0 to len(list) - 1 do
        total = total + list[i]
    ${k.end}
    return total / len(list)
${k.end}

${k.show} "Language:", name
${k.show} "Scores:", scores, "average:", average(scores)

${k.let} n = 1
while n <= 3 do
    if n % 2 == 0 then
        ${k.show} n, "is even"
    else
        ${k.show} n, "is odd"
    ${k.end}
    n = n + 1
${k.end}

${k.try}
    ${k.show} scores[10]
${k.catch} e
    ${k.show} "Handled ->", e
${k.end}
`;
  }

  // ------------------------------------------------------------------ generators
  const pyStr = (s) => JSON.stringify(String(s));
  function generatePython(cfg) {
    const kw = Object.entries(cfg.keywords).map(([k, v]) => `    ${pyStr(k)}: ${pyStr(v)},`).join("\n");
    const block = `# --- BEGIN CONFIG ---
# Generated by Language Creator AI on ${new Date().toISOString().slice(0, 10)}
LANGUAGE_NAME = ${pyStr(cfg.name)}
FILE_EXTENSION = ${pyStr(cfg.extension)}
KEYWORDS = {
${kw}
}
COMMENT = ${pyStr(cfg.comment)}
INTEGER_DIVISION = ${cfg.intDivision ? "True" : "False"}
# --- END CONFIG ---`;
    const slug = slugify(cfg.name);
    return EMBER_TEMPLATES.python
      .replace(/# --- BEGIN CONFIG ---[\s\S]*?# --- END CONFIG ---/, () => block)
      .replace("Ember - a small, readable programming language.", () => `${cfg.name} - a programming language designed with Language Creator AI.`)
      .replace(/ember\.py/g, () => `${slug}.py`)
      .replace(/program\.emb/g, () => `program${cfg.extension}`);
  }
  function generateRacket(cfg) {
    const kw = Object.entries(cfg.keywords).map(([k, v]) => `${pyStr(k)} ${pyStr(v)}`).join(" ");
    const block = `;; --- BEGIN CONFIG ---
;; Generated by Language Creator AI on ${new Date().toISOString().slice(0, 10)}
(define LANGUAGE-NAME ${pyStr(cfg.name)})
(define KEYWORDS
  (hash ${kw}))
(define COMMENT ${pyStr(cfg.comment)})
(define INTEGER-DIVISION ${cfg.intDivision ? "#t" : "#f"})
;; --- END CONFIG ---`;
    const slug = slugify(cfg.name);
    return EMBER_TEMPLATES.racket
      .replace(/;; --- BEGIN CONFIG ---[\s\S]*?;; --- END CONFIG ---/, () => block)
      .replace(";; Ember (core subset) - interpreter written in Racket for DrRacket", () => `;; ${cfg.name} (core subset) - interpreter written in Racket for DrRacket`)
      .replace(/examples\/calculator\.emb/g, () => `calculator${cfg.extension}`)
      .replace(/ember\.rkt/g, () => `${slug}.rkt`);
  }

  function generateSpec(cfg) {
    const k = cfg.keywords;
    const lines = [];
    lines.push(`# ${cfg.name} - Language Specification`, "");
    lines.push(`Designed with **Language Creator AI**. Implementation language: **${state.impl === "racket" ? "DrRacket (Racket)" : "Python 3"}**. Source files use the \`${cfg.extension}\` extension.`, "");
    lines.push("## Keyword summary", "", "| Purpose | Keyword |", "|---|---|");
    const purposes = { let: "Declare a variable", show: "Output", func: "Declare a function", end: "Close a block", try: "Protected block", catch: "Error handler" };
    for (const [canon, word] of Object.entries(k)) lines.push(`| ${purposes[canon]} | \`${word}\` |`);
    lines.push(`| Comment | \`${cfg.comment}\` |`);
    lines.push(`| Fixed keywords | ${Ember.FIXED_KEYWORDS.map((w) => "`" + w + "`").join(" ")} |`, "");
    STAGES.forEach((stage, i) => {
      lines.push(`## ${i + 1}. ${stage.title}`, "");
      lines.push(`**What it means.** ${stripTags(stage.explanation)}`, "");
      lines.push("**How it is designed in " + cfg.name + ".**", "");
      for (const d of stage.decisions) {
        const o = chosenOption(stage, d);
        if (state.choices[choiceKey(stage, d)] === "custom") {
          lines.push(`- *${d.label}:* custom choice (${customKeys(d).map((x) => `${x} = \`${(state.custom[x] || "").trim() || (d.options[0].config || {})[x]}\``).join(", ")}).`);
        } else {
          const opt = o || d.options[0];
          lines.push(`- *${d.label}:* ${stripTags(opt.design)}${o ? "" : " _(default - not yet chosen)_"} - **${opt.implemented ? "implemented" : "design only"}**`);
        }
      }
      lines.push("", "**Example.**", "", "```", stage.example(cfg), "```", "");
      lines.push(`**Status:** ${stage.status}. ${stripTags(stage.statusNote)}`, "");
      const qa = stage.questions.map((q, qi) => [q, (state.answers[`${stage.id}.${qi}`] || "").trim()]).filter(([, a]) => a);
      if (qa.length) {
        lines.push("**Design questions.**", "");
        qa.forEach(([q, a]) => lines.push(`- *${q}*  `, `  ${a}`));
        lines.push("");
      }
    });
    lines.push("## Arithmetic calculator", "", "```", calculatorProgram(cfg).trim(), "```", "");
    lines.push("Expected output:", "", "```", "Addition: 25", "Subtraction: 15", "Multiplication: 100", `Division: ${cfg.intDivision ? "4" : "4.0"}`, "```", "");
    return lines.join("\n");
  }

  function generateReadme(cfg) {
    const slug = slugify(cfg.name);
    const py = state.impl !== "racket";
    const files = [
    [py ? `${slug}.py` : `${slug}.rkt`, py ? "the interpreter (Python 3, no extra packages)" : "the interpreter (Racket / DrRacket)"],
    [`calculator${cfg.extension}`, "the required arithmetic calculator"],
    [`division_by_zero${cfg.extension}`, "division-by-zero error handling demo"],
  ];
  if (py) files.push([`tour${cfg.extension}`, "a short tour of the language"]);
  files.push(["LANGUAGE_SPEC.md", "the full language specification"]);
  const width = Math.max(...files.map(([f]) => f.length)) + 3;
  const title = `${cfg.name} - prototype generated by Language Creator AI`;
  return `${title}
${"=".repeat(title.length)}

Files
${files.map(([f, d]) => "  " + f.padEnd(width) + d).join("\n")}

How to run
${py ? `  python ${slug}.py calculator${cfg.extension}
  python ${slug}.py division_by_zero${cfg.extension}
  python ${slug}.py --tokens calculator${cfg.extension}   (show tokens)
  python ${slug}.py --ast calculator${cfg.extension}      (show syntax tree)
  python ${slug}.py                          (interactive REPL)` : `  DrRacket: open ${slug}.rkt and press Run (runs calculator${cfg.extension})
  Terminal: racket ${slug}.rkt calculator${cfg.extension}
  Note: the Racket version implements the core subset
        (no lists, for-loops or break).`}

Expected output of the calculator
  Addition: 25
  Subtraction: 15
  Multiplication: 100
  Division: ${cfg.intDivision ? "4" : "4.0"}
`;
  }

  function prototypeFiles(cfg) {
    const slug = slugify(cfg.name);
    const files = [];
    if (state.impl === "racket") files.push([`${slug}/${slug}.rkt`, generateRacket(cfg)]);
    else files.push([`${slug}/${slug}.py`, generatePython(cfg)]);
    files.push([`${slug}/calculator${cfg.extension}`, calculatorProgram(cfg)]);
    files.push([`${slug}/division_by_zero${cfg.extension}`, divisionByZeroProgram(cfg)]);
    if (state.impl !== "racket") files.push([`${slug}/tour${cfg.extension}`, tourProgram(cfg)]);
    files.push([`${slug}/LANGUAGE_SPEC.md`, generateSpec(cfg)]);
    files.push([`${slug}/README.txt`, generateReadme(cfg)]);
    return files;
  }

  // Minimal ZIP writer (STORE method, no compression) so the site works offline.
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function makeZip(files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const [name, text] of files) {
      const nameBytes = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true); local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true); cen.setUint16(12, dosTime, true); cen.setUint16(14, dosDate, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
      cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    }
    const cenSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  function download(filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`Downloaded ${filename}`);
  }

  // ------------------------------------------------------------------ design assistant
  const DRAFTS = {
    lexical: (c) => [
      `Reserved keywords are ${Object.values(c.keywords).join(", ")} plus ${Ember.FIXED_KEYWORDS.join(", ")}. They cannot be used as variable names.`,
      `Identifiers start with a letter or underscore and may contain letters, digits and underscores. ${c.name} is case-sensitive (Total and total are different).`,
      `Strings use double quotes, e.g. "Hello". Escapes: \\n newline, \\t tab, \\" quote, \\\\ backslash. Comments start with ${c.comment}.`,
    ],
    syntax: (c) => [
      `A newline ends a statement; a semicolon can separate several statements on one line. Newlines inside parentheses are ignored.`,
      `Blocks start with a keyword (then, do, or a function header) and always end with ${c.keywords.end}.`,
      `Standard math precedence: * / % before + -, so 2 + 3 * 4 = 14. Parentheses override precedence; operators are left-associative.`,
    ],
    semantics: (c) => [
      c.intDivision ? "int / int gives an int truncated toward zero (20 / 5 = 4, 7 / 2 = 3). If either side is a float, the result is a float." : "Division always gives a float (7 / 2 = 3.5).",
      "Operands and arguments are evaluated eagerly from left to right; and/or short-circuit.",
      "Only false and nil are false; every other value (including 0 and \"\") is true.",
    ],
    types: (c) => [
      "int, float, string, bool, nil (nothing) and list. Functions are values too.",
      "Types are checked dynamically, while the program runs (strong typing - no silent conversions except string +).",
      `Combining a string with + converts the other value to text ("Age: " + 21 = "Age: 21"). Other mismatches, such as "a" * 3, raise a TypeError.`,
    ],
    variables: (c) => [
      `Yes - variables are declared with ${c.keywords.let} before use. Declaring the same name twice in one scope is a NameError; assigning to an undeclared name is a NameError.`,
      "Block scope: a variable declared inside an if, loop or function body is visible only inside that block (and blocks nested in it).",
      "Yes - an inner block may declare a variable with the same name, which shadows the outer one until the block ends.",
    ],
    operators: (c) => [
      "+ - * / % on numbers; + also joins strings and lists. Power is provided by the pow() built-in.",
      "Low to high: or, and, not, comparisons (== != < <= > >=), + -, * / %, unary minus. Binary operators are left-associative.",
      "Both: words (and, or, not) and symbols (&&, ||, !) are accepted.",
    ],
    control: (c) => [
      `if condition then ... elif condition then ... else ... ${c.keywords.end}`,
      `while condition do ... ${c.keywords.end} and for i in 1 to 10 do ... ${c.keywords.end}. break leaves the innermost loop early.`,
      "Yes - for i in 1 to 5 runs with i = 1, 2, 3, 4, 5 (inclusive).",
    ],
    functions: (c) => [
      `${c.keywords.func} name(a, b) ... ${c.keywords.end}; called as name(1, 2). The number of arguments must match the number of parameters (otherwise TypeError).`,
      "return value sends a result back to the caller; a function without return gives nil.",
      "Yes - recursion is allowed, functions can be nested, stored in variables and returned (closures capture their defining scope).",
    ],
    memory: (c) => [
      "The runtime. Values and scopes are allocated on the heap automatically and reclaimed by the host garbage collector.",
      "When the block or function that created it finishes and no closure still refers to that scope.",
      "Recursion is limited to 200 nested calls; deeper calls raise a StackOverflow error that can be caught.",
    ],
    libraries: (c) => [
      "Output (" + c.keywords.show + "), input (ask), conversion (str, int, float, type), math (abs, max, min, pow, round, sqrt), lists (len, push, pop) and strings (upper, lower).",
      "In the prototype all built-ins are global. A future version would add modules loaded with a 'use' statement.",
      "Yes - built-ins check their arguments and raise TypeError or ValueError with a clear message.",
    ],
    errors: (c) => [
      "Before running: LexError (bad character, unterminated string) and SyntaxError (e.g. missing " + c.keywords.end + "). While running: NameError, TypeError, ValueError, IndexError, DivisionByZero, StackOverflow.",
      "The error kind, a readable message and the line number, e.g. Error [line 9] DivisionByZero: cannot divide 20 by zero.",
      `Wrap risky code in ${c.keywords.try} ... ${c.keywords.catch} err ... ${c.keywords.end}; raise your own error with throw "message".`,
    ],
  };

  function assistantAnalysis(stage, cfg) {
    const notes = [];
    for (const d of stage.decisions) {
      const v = state.choices[choiceKey(stage, d)];
      if (!v) { notes.push({ kind: "todo", text: `Choose an option for <b>${esc(d.label)}</b> (recommended: <b>${esc(d.options[0].title)}</b>).` }); continue; }
      if (v === "custom") { notes.push({ kind: "ok", text: `Custom ${esc(d.label.toLowerCase())}: ${customKeys(d).map((k) => `<code>${esc(cfg.keywords[k] || cfg[k] || "")}</code>`).join(" / ")}.` }); continue; }
      const o = chosenOption(stage, d);
      if (o && !o.implemented) notes.push({ kind: "warn", text: `<b>${esc(o.title)}</b> is a valid design idea, but it is <b>design-only</b>: the prototype implements <b>${esc(d.options.find((x) => x.implemented).title)}</b>. Mark it as future work in your presentation.` });
      else if (o) notes.push({ kind: "ok", text: `<b>${esc(o.title)}</b> is implemented in the prototype.` });
    }
    if (stage.id === "semantics" && !cfg.intDivision) notes.push({ kind: "warn", text: "With real division the calculator prints <code>Division: 4.0</code>, but the assignment expects <code>Division: 4</code>." });
    if (state.impl === "racket" && (stage.id === "control" || stage.id === "types" || stage.id === "libraries")) notes.push({ kind: "warn", text: "The DrRacket prototype implements the core subset: no lists, for-loops or break, and 7 built-ins." });
    for (const p of validateConfig(cfg)) notes.push({ kind: "error", text: esc(p) });
    return notes;
  }

  // ------------------------------------------------------------------ rendering: header and router
  function updateHeader() {
    const done = completedCount();
    $("#nav-progress").textContent = `${done}/11`;
    $("#nav-progress").title = `${done} of 11 stages decided`;
    $("#brand-lang").textContent = state.langName ? `· ${state.langName}` : "";
  }

  function route() {
    const hash = location.hash.replace(/^#\/?/, "") || "home";
    const [view, arg] = hash.split("/");
    const views = ["home", "design", "generate", "playground", "manual", "technical"];
    const v = views.includes(view) ? view : "home";
    $$(".view").forEach((el) => el.classList.toggle("active", el.id === `view-${v}`));
    $$(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.view === v));
    if (v === "home") renderHome();
    if (v === "design") {
      const n = parseInt(arg, 10);
      if (n >= 1 && n <= 11) state.current = n - 1;
      renderDesigner();
    }
    if (v === "generate") renderGenerate();
    if (v === "playground") renderPlayground();
    updateHeader();
    save();
    window.scrollTo(0, 0);
    const main = $(`#view-${v}`);
    if (main) main.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ home
  function renderHome() {
    $("#lang-name").value = state.langName;
    $("#lang-ext").value = state.extension;
    $("#lang-ext").placeholder = extension();
    $$('input[name="impl"]').forEach((r) => { r.checked = r.value === state.impl; });
    const done = completedCount();
    $("#home-resume").hidden = done === 0 && !state.langName;
    $("#home-resume-text").textContent = `${state.langName || "Your language"}: ${done} of 11 stages decided, ${answeredCount()} questions answered.`;
  }

  // ------------------------------------------------------------------ designer
  function renderStepper() {
    $("#stepper").innerHTML = STAGES.map((s, i) => `
      <li><a href="#design/${i + 1}" class="step ${i === state.current ? "current" : ""} ${stageComplete(i) ? "done" : ""}" ${i === state.current ? 'aria-current="step"' : ""}>
        <span class="step-num">${stageComplete(i) ? "✓" : i + 1}</span><span class="step-name">${esc(s.title)}</span></a></li>`).join("") +
      `<li><a href="#generate" class="step step-gen"><span class="step-num">↓</span><span class="step-name">Generate prototype</span></a></li>`;
  }

  function renderDesigner() {
    const i = state.current, stage = STAGES[i], cfg = getConfig();
    renderStepper();
    const done = completedCount();
    $("#progress-fill").style.width = `${(done / 11) * 100}%`;
    $("#progress-label").textContent = `Stage ${i + 1} of 11 · ${done} decided · ${Math.round((done / 11) * 100)}% complete`;
    $("#progress-bar").setAttribute("aria-valuenow", String(done));

    const decisionsHtml = stage.decisions.map((d) => {
      const key = choiceKey(stage, d);
      const sel = state.choices[key];
      const cards = d.options.map((o) => `
        <button type="button" class="option ${sel === o.value ? "selected" : ""}" data-choice="${esc(key)}" data-value="${esc(o.value)}" aria-pressed="${sel === o.value}">
          <span class="option-head"><span class="option-title">${esc(o.title)}</span>
          <span class="badge ${o.implemented ? "badge-ok" : "badge-design"}">${o.implemented ? "Implemented" : "Design only"}</span></span>
          <span class="option-desc">${esc(o.desc)}</span>
        </button>`).join("");
      const ck = customKeys(d);
      const customHtml = ck.length ? `
        <div class="custom-row ${sel === "custom" ? "selected" : ""}">
          <button type="button" class="option option-custom ${sel === "custom" ? "selected" : ""}" data-choice="${esc(key)}" data-value="custom" aria-pressed="${sel === "custom"}">
            <span class="option-title">Your own</span><span class="option-desc">Type a custom spelling</span></button>
          ${ck.map((k) => `<label class="custom-field"><span>${esc(k === "comment" ? "comment marker" : k + " keyword")}</span>
            <input type="text" data-custom="${esc(k)}" data-choice="${esc(key)}" value="${esc(state.custom[k] || "")}" placeholder="${esc((d.options[0].config || {})[k] || "")}" maxlength="16" spellcheck="false" autocomplete="off"></label>`).join("")}
        </div>` : "";
      return `<fieldset class="decision"><legend>${esc(d.label)}</legend><div class="options">${cards}</div>${customHtml}</fieldset>`;
    }).join("");

    const questionsHtml = stage.questions.map((q, qi) => `
      <label class="question"><span class="q-text">${qi + 1}. ${esc(q)}</span>
      <textarea rows="2" data-answer="${esc(stage.id)}.${qi}" placeholder="Your design decision...">${esc(state.answers[`${stage.id}.${qi}`] || "")}</textarea></label>`).join("");

    const designList = stage.decisions.map((d) => {
      const v = state.choices[choiceKey(stage, d)];
      if (v === "custom") return `<li>${esc(d.label)}: custom - ${customKeys(d).map((k) => `<code>${esc(k === "comment" ? cfg.comment : cfg.keywords[k])}</code>`).join(" / ")}</li>`;
      const o = chosenOption(stage, d) || d.options[0];
      return `<li>${o.design}${chosenOption(stage, d) ? "" : ' <span class="muted">(default until you choose)</span>'}</li>`;
    }).join("");

    $("#stage").innerHTML = `
      <header class="stage-head">
        <div class="stage-icon" aria-hidden="true">${esc(stage.icon)}</div>
        <div><p class="eyebrow">Stage ${i + 1} of 11</p><h2 id="stage-title">${esc(stage.title)}</h2><p class="stage-summary">${esc(stage.summary)}</p></div>
      </header>
      <section class="card"><h3>What it means</h3><p>${stage.explanation}</p></section>
      <section class="card"><h3>Design suggestions</h3><p class="muted small">Pick one option per decision. "Implemented" options are supported by the generated interpreter.</p>${decisionsHtml}</section>
      <section class="card"><h3>Questions to guide your decisions</h3>${questionsHtml}</section>
      <div class="two-col">
        <section class="card"><h3>How it works in ${esc(cfg.name)}</h3><ul class="design-list">${designList}</ul>
          <h4>Example</h4><pre class="code"><code>${esc(stage.example(cfg))}</code></pre>
          <button type="button" class="btn btn-ghost btn-sm" id="try-example">Run this example in the Playground →</button></section>
        <section class="card"><h3>Implementation status</h3>
          <p><span class="badge badge-big ${stage.status.startsWith("Implemented") ? "badge-ok" : "badge-design"}">${esc(stage.status)}</span></p>
          <p>${esc(stage.statusNote)}</p></section>
      </div>`;

    // Design assistant panel
    const notes = assistantAnalysis(stage, cfg);
    $("#assistant-body").innerHTML = `
      <ul class="assist-notes">${notes.map((n) => `<li class="note note-${n.kind}">${n.text}</li>`).join("")}</ul>
      <h4>Tips</h4><ul class="assist-tips">${stage.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

    $("#prev-stage").disabled = i === 0;
    $("#next-stage").textContent = i === 10 ? "Review & generate →" : "Next stage →";
  }

  function onDesignerClick(e) {
    const opt = e.target.closest(".option[data-choice]");
    if (opt) {
      state.choices[opt.dataset.choice] = opt.dataset.value;
      save();
      renderDesigner();
      updateHeader();
      const again = $(`.option[data-choice="${CSS.escape(opt.dataset.choice)}"][data-value="${CSS.escape(opt.dataset.value)}"]`);
      if (again) again.focus();
      if (opt.dataset.value === "custom") {
        const input = $(`input[data-choice="${CSS.escape(opt.dataset.choice)}"]`);
        if (input) input.focus();
      }
      return;
    }
    if (e.target.id === "try-example") {
      state.code = STAGES[state.current].example(getConfig());
      save();
      location.hash = "#playground";
    }
  }
  function onDesignerInput(e) {
    const t = e.target;
    if (t.dataset.answer) { state.answers[t.dataset.answer] = t.value; save(); return; }
    if (t.dataset.custom) {
      state.custom[t.dataset.custom] = t.value.trim();
      state.choices[t.dataset.choice] = "custom";
      save();
      clearTimeout(onDesignerInput.timer);
      onDesignerInput.timer = setTimeout(() => {
        const pos = t.selectionStart, key = t.dataset.custom;
        renderDesigner(); updateHeader();
        const again = $(`input[data-custom="${CSS.escape(key)}"]`);
        if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
      }, 500);
    }
  }

  // ------------------------------------------------------------------ generate
  function renderGenerate() {
    const cfg = getConfig();
    const problems = validateConfig(cfg);
    $$('input[name="impl2"]').forEach((r) => { r.checked = r.value === state.impl; });
    $("#gen-title").textContent = `Generate ${cfg.name}`;
    const rows = STAGES.map((stage, i) => {
      const parts = stage.decisions.map((d) => {
        const v = state.choices[choiceKey(stage, d)];
        if (!v) return `<span class="muted">${esc(d.label)}: not chosen (default ${esc(d.options[0].title)})</span>`;
        if (v === "custom") return `${esc(d.label)}: <code>${customKeys(d).map((k) => esc(k === "comment" ? cfg.comment : cfg.keywords[k])).join(" / ")}</code>`;
        const o = chosenOption(stage, d);
        return `${esc(d.label)}: <b>${esc(o.title)}</b>${o.implemented ? "" : ' <span class="badge badge-design">design only</span>'}`;
      }).join("<br>");
      return `<tr><td>${i + 1}</td><td><a href="#design/${i + 1}">${esc(stage.title)}</a></td><td>${parts}</td>
        <td><span class="badge ${stage.status.startsWith("Implemented") ? "badge-ok" : "badge-design"}">${esc(stage.status)}</span></td></tr>`;
    }).join("");
    $("#gen-table tbody").innerHTML = rows;
    $("#gen-keywords").innerHTML = Object.entries(cfg.keywords).map(([k, v]) => `<div class="kw"><span>${esc(k)}</span><code>${esc(v)}</code></div>`).join("") +
      `<div class="kw"><span>comment</span><code>${esc(cfg.comment)}</code></div><div class="kw"><span>int / int</span><code>${cfg.intDivision ? "integer" : "float"}</code></div><div class="kw"><span>extension</span><code>${esc(cfg.extension)}</code></div>`;
    $("#gen-problems").innerHTML = problems.length
      ? `<div class="alert alert-error"><b>Fix these before generating:</b><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
      : (completedCount() < 11 ? `<div class="alert alert-warn">${11 - completedCount()} stage(s) still use default choices. You can generate now or go back and decide.</div>` : `<div class="alert alert-ok">All 11 stages decided. Your language is ready to generate.</div>`);
    $("#gen-program").textContent = calculatorProgram(cfg);
    let output;
    try {
      const out = [];
      Ember.run(calculatorProgram(cfg), cfg, { out: (s) => out.push(s) });
      output = out.join("\n");
    } catch (e) { output = "Error " + e; }
    $("#gen-output").textContent = output;
    $$(".gen-btn").forEach((b) => { b.disabled = problems.length > 0; });
    $("#dl-interp").textContent = state.impl === "racket" ? `Interpreter (${slugify(cfg.name)}.rkt)` : `Interpreter (${slugify(cfg.name)}.py)`;
  }

  function onGenerateClick(e) {
    const btn = e.target.closest("[data-gen]");
    if (!btn || btn.disabled) return;
    const cfg = getConfig(), slug = slugify(cfg.name);
    switch (btn.dataset.gen) {
      case "zip": download(`${slug}_prototype.zip`, makeZip(prototypeFiles(cfg))); break;
      case "interp": state.impl === "racket" ? download(`${slug}.rkt`, generateRacket(cfg)) : download(`${slug}.py`, generatePython(cfg)); break;
      case "calc": download(`calculator${cfg.extension}`, calculatorProgram(cfg)); break;
      case "spec": download(`${slug}_spec.md`, generateSpec(cfg), "text/markdown;charset=utf-8"); break;
      case "play": state.code = calculatorProgram(cfg); save(); location.hash = "#playground"; break;
    }
  }

  // ------------------------------------------------------------------ playground
  const EXAMPLES = { calculator: calculatorProgram, division: divisionByZeroProgram, tour: tourProgram };
  let playTab = "output";

  function renderPlayground() {
    const cfg = getConfig();
    if (state.code == null) state.code = calculatorProgram(cfg);
    const ed = $("#editor");
    if (document.activeElement !== ed) ed.value = state.code;
    updateGutter();
    $("#play-lang").textContent = `${cfg.name} (${cfg.extension})`;
    $("#play-ref").innerHTML = `
      <div class="ref-grid">${Object.entries(cfg.keywords).map(([k, v]) => `<div><span class="muted">${esc(k)}</span> <code>${esc(v)}</code></div>`).join("")}
      <div><span class="muted">comment</span> <code>${esc(cfg.comment)}</code></div></div>
      <p class="small muted">Fixed: ${Ember.FIXED_KEYWORDS.map((w) => `<code>${w}</code>`).join(" ")}</p>
      <p class="small muted">Built-ins: ${Ember.BUILTIN_NAMES.map((w) => `<code>${w}</code>`).join(" ")}</p>`;
    const problems = validateConfig(cfg);
    $("#play-warning").hidden = problems.length === 0;
    $("#play-warning").textContent = problems.length ? "Your keyword choices have problems - the Playground is using them anyway: " + problems[0] : "";
  }
  function updateGutter() {
    const n = $("#editor").value.split("\n").length;
    $("#gutter").textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n");
    $("#gutter").scrollTop = $("#editor").scrollTop;
  }
  function runProgram() {
    const cfg = getConfig(), src = $("#editor").value;
    state.code = src; save();
    const outEl = $("#play-output");
    outEl.innerHTML = "";
    const add = (text, cls) => { const div = document.createElement("div"); div.textContent = text; if (cls) div.className = cls; outEl.appendChild(div); };
    try {
      if (playTab === "tokens") { add(Ember.tokensToText(Ember.tokenize(src, cfg))); return; }
      if (playTab === "ast") { add(Ember.astToText(Ember.parse(src, cfg))); return; }
      const t0 = performance.now();
      let count = 0;
      Ember.run(src, cfg, { out: (s) => { count++; add(s); }, ask: (q) => window.prompt(q) || "" });
      add(`✓ finished in ${(performance.now() - t0).toFixed(1)} ms`, "out-ok");
      if (!count) outEl.prepend(Object.assign(document.createElement("div"), { className: "muted", textContent: "(no output)" }));
    } catch (e) {
      if (e instanceof Ember.EmberError) add("Error " + e.toString(), "out-err");
      else add("Internal error: " + e.message, "out-err");
    }
  }

  // ------------------------------------------------------------------ toast
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // ------------------------------------------------------------------ wiring
  function init() {
    // home
    $("#lang-name").addEventListener("input", (e) => { state.langName = e.target.value.slice(0, 40); $("#lang-ext").placeholder = extension(); updateHeader(); save(); });
    $("#lang-ext").addEventListener("input", (e) => { state.extension = e.target.value.slice(0, 8); save(); });
    $$('input[name="impl"], input[name="impl2"]').forEach((r) => r.addEventListener("change", (e) => { state.impl = e.target.value; save(); if (location.hash.startsWith("#generate")) renderGenerate(); }));
    $("#start-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!state.langName.trim()) { $("#lang-name").focus(); $("#name-error").hidden = false; return; }
      $("#name-error").hidden = true;
      location.hash = `#design/${state.current + 1}`;
    });
    $("#load-sample").addEventListener("click", () => {
      state = freshState();
      state.langName = "Ember"; state.extension = ".emb";
      for (const s of STAGES) for (const d of s.decisions) state.choices[choiceKey(s, d)] = d.options[0].value;
      for (const s of STAGES) DRAFTS[s.id](getConfig()).forEach((a, qi) => { state.answers[`${s.id}.${qi}`] = a; });
      save(); toast("Loaded the Ember sample design"); location.hash = "#design/1"; route();
    });
    $("#reset-all").addEventListener("click", () => {
      if (!window.confirm("Clear your whole design and start over?")) return;
      state = freshState(); save(); toast("Design cleared"); location.hash = "#home"; route();
    });

    // designer
    $("#stage").addEventListener("click", onDesignerClick);
    $("#stage").addEventListener("input", onDesignerInput);
    $("#prev-stage").addEventListener("click", () => { if (state.current > 0) location.hash = `#design/${state.current}`; });
    $("#next-stage").addEventListener("click", () => { location.hash = state.current < 10 ? `#design/${state.current + 2}` : "#generate"; });
    $("#assist-draft").addEventListener("click", () => {
      const stage = STAGES[state.current], drafts = DRAFTS[stage.id](getConfig());
      let filled = 0;
      drafts.forEach((a, qi) => { const k = `${stage.id}.${qi}`; if (!(state.answers[k] || "").trim()) { state.answers[k] = a; filled++; } });
      save(); renderDesigner();
      toast(filled ? `Drafted ${filled} answer(s) - edit them in your own words` : "All questions already have answers");
    });
    $("#assist-recommend").addEventListener("click", () => {
      const stage = STAGES[state.current];
      stage.decisions.forEach((d) => { const k = choiceKey(stage, d); if (!state.choices[k]) state.choices[k] = d.options[0].value; });
      save(); renderDesigner(); updateHeader(); toast("Applied the recommended options for undecided choices");
    });

    // generate
    $("#view-generate").addEventListener("click", onGenerateClick);

    // playground
    const ed = $("#editor");
    ed.addEventListener("input", () => { state.code = ed.value; updateGutter(); save(); });
    ed.addEventListener("scroll", () => { $("#gutter").scrollTop = ed.scrollTop; });
    ed.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runProgram(); }
      else if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const s = ed.selectionStart;
        ed.setRangeText("    ", s, ed.selectionEnd, "end");
        state.code = ed.value; updateGutter();
      }
    });
    $("#run-btn").addEventListener("click", runProgram);
    $("#example-select").addEventListener("change", (e) => {
      const f = EXAMPLES[e.target.value];
      if (f) { state.code = f(getConfig()); ed.value = state.code; updateGutter(); save(); runProgram(); }
      e.target.value = "";
    });
    $$(".tab[data-tab]").forEach((t) => t.addEventListener("click", () => {
      playTab = t.dataset.tab;
      $$(".tab[data-tab]").forEach((x) => { x.classList.toggle("active", x === t); x.setAttribute("aria-selected", String(x === t)); });
      runProgram();
    }));
    $("#download-code").addEventListener("click", () => download(`program${getConfig().extension}`, ed.value));

    // theme toggle
    const applyTheme = (t) => { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
    try { applyTheme(localStorage.getItem("lcai-theme")); } catch (e) { /* ignore */ }
    $("#theme-toggle").addEventListener("click", () => {
      const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      const next = dark ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem("lcai-theme", next); } catch (e) { /* ignore */ }
    });

    window.addEventListener("hashchange", route);
    route();
  }

  // Exposed for automated tests and the console.
  window.LanguageCreator = { getConfig, validateConfig, generatePython, generateRacket, generateSpec, calculatorProgram, divisionByZeroProgram, prototypeFiles, makeZip, state: () => state };
  document.addEventListener("DOMContentLoaded", init);
})();
