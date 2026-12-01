// Builds Ember_Language_Creator_AI.pptx  -  run:  node presentation/build_deck.js
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");

const ROOT = path.resolve(__dirname, "..");
const SHOT = (f) => path.join(ROOT, "screenshots", f);
const OUT = path.join(__dirname, "Ember_Language_Creator_AI.pptx");
const STUDENT = "Nnamdi Hill";

const THEME = {
  name: "Ember",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1B1F2A", lt1: "FFFFFF", dk2: "2E3442", lt2: "F4F5F7",
    accent1: "D9480F", accent2: "F59E0B", accent3: "15803D", accent4: "A16207",
    accent5: "6B7280", accent6: "B45309", hlink: "D9480F", folHlink: "B45309",
  },
};
const HEX = { code: "171A21", codeInk: "E7E9EE", kw: "FF9E64", str: "9ECE6A", com: "8B93A3", out: "B8F5C8" };

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625 in
pres.title = "Ember - Language Creator AI";
pres.author = STUDENT;
pres.subject = "CMPSC 460 - Design and Build Your Own Programming Language";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------------------------------------------------------------- layouts
pres.defineSlideMaster({
  title: "TITLE_DARK",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.35, w: 8.8, h: 1.5, fontSize: 40, bold: true, color: C.background1, valign: "bottom", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 3.0, w: 8.8, h: 1.6, fontSize: 18, color: "D1D5DB", valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.background1 },
  margin: [0.5, 0.5, 0.5, 0.5],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.28, w: 9.0, h: 0.7, fontSize: 30, bold: true, color: C.text1, valign: "middle", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { text: { text: "Ember  ·  Language Creator AI  ·  CMPSC 460", options: { x: 0.5, y: 5.2, w: 6, h: 0.3, fontSize: 10, color: C.accent5 } } },
  ],
  slideNumber: { x: 9.0, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});
pres.defineSlideMaster({
  title: "COMPONENT",
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 1.25, y: 0.28, w: 8.25, h: 0.7, fontSize: 30, bold: true, color: C.text1, valign: "middle", align: "left", fontFace: THEME.headFontFace }, text: "" } },
    { text: { text: "Ember  ·  Language Creator AI  ·  CMPSC 460", options: { x: 0.5, y: 5.2, w: 6, h: 0.3, fontSize: 10, color: C.accent5 } } },
  ],
  slideNumber: { x: 9.0, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});

// ---------------------------------------------------------------- helpers
let objId = 0;
const nm = (s) => `${s}-${++objId}`;

function codeBox(slide, code, x, y, w, h, opts) {
  opts = opts || {};
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: HEX.code }, rectRadius: 0.08, line: { color: HEX.code }, objectName: nm("code-bg") });
  if (opts.label) {
    slide.addText(opts.label, { x: x + 0.15, y: y + 0.08, w: w - 0.3, h: 0.25, fontSize: 10, color: "9AA3B2", fontFace: "Courier New", margin: 0, isTextBox: true, objectName: nm("code-label") });
  }
  const top = opts.label ? 0.36 : 0.12;
  const runs = [];
  code.split("\n").forEach((line, i, arr) => {
    const parts = highlight(line, opts.output);
    parts.forEach((p, j) => runs.push({ text: p.text, options: Object.assign({ color: p.color }, j === parts.length - 1 && i < arr.length - 1 ? { breakLine: true } : {}) }));
    if (!parts.length && i < arr.length - 1) runs.push({ text: " ", options: { breakLine: true } });
  });
  slide.addText(runs, { x: x + 0.15, y: y + top, w: w - 0.3, h: h - top - 0.1, fontSize: opts.size || 11, fontFace: "Courier New", valign: "top", margin: 0, paraSpaceAfter: 0, isTextBox: true, objectName: nm("code") });
}
const KEYWORDS = ["let", "show", "func", "end", "try", "catch", "if", "then", "elif", "else", "while", "do", "for", "in", "to", "return", "throw", "break", "and", "or", "not", "true", "false", "nil"];
function highlight(line, isOutput) {
  if (isOutput) return line.length ? [{ text: line, color: line.startsWith("Error") ? "FF8A80" : HEX.out }] : [];
  const out = [];
  const re = /(#.*$)|("(?:[^"\\]|\\.)*")|([A-Za-z_][A-Za-z0-9_]*)|([^A-Za-z_"#]+)/g;
  let m;
  while ((m = re.exec(line))) {
    if (m[1]) out.push({ text: m[1], color: HEX.com });
    else if (m[2]) out.push({ text: m[2], color: HEX.str });
    else if (m[3]) out.push({ text: m[3], color: KEYWORDS.includes(m[3]) ? HEX.kw : HEX.codeInk });
    else out.push({ text: m[4], color: HEX.codeInk });
  }
  return out;
}
function numberBadge(slide, n) {
  slide.addShape(pres.shapes.OVAL, { x: 0.5, y: 0.35, w: 0.58, h: 0.58, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: nm("badge") });
  slide.addText(String(n), { x: 0.5, y: 0.35, w: 0.58, h: 0.58, fontSize: 20, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, fontFace: THEME.headFontFace, isTextBox: true, objectName: nm("badge-num") });
}
function statusPill(slide, text, implemented, x, y, w) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.34, rectRadius: 0.17, fill: { color: implemented ? "E8F6ED" : "FDF6E3" }, line: { color: implemented ? "E8F6ED" : "FDF6E3" }, objectName: nm("pill") });
  slide.addText(text, { x, y, w, h: 0.34, fontSize: 11, bold: true, color: implemented ? C.accent3 : C.accent4, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: nm("pill-text") });
}
function labeled(slide, label, body, x, y, w, h, size) {
  slide.addText(label.toUpperCase(), { x, y, w, h: 0.26, fontSize: 10, bold: true, color: C.accent1, charSpacing: 1, margin: 0, isTextBox: true, objectName: nm("label") });
  const runs = Array.isArray(body)
    ? body.map((b, i) => ({ text: b, options: { bullet: true, breakLine: i < body.length - 1 } }))
    : [{ text: body }];
  slide.addText(runs, { x, y: y + 0.28, w, h: h - 0.28, fontSize: size || 13, color: C.text1, valign: "top", margin: 0, paraSpaceAfter: 4, isTextBox: true, objectName: nm("body") });
}
function image(slide, file, x, y, w, h, opts) {
  slide.addImage(Object.assign({ path: SHOT(file), x, y, w, h, altText: (opts && opts.alt) || file }, opts && opts.sizing ? { sizing: opts.sizing } : {}));
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { type: "none" }, line: { color: "D1D5DB", width: 0.75 }, objectName: nm("frame") });
}

// ---------------------------------------------------------------- slides
pres.addSection({ title: "Introduction" });

// 1. Title
{
  const s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Introduction" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 0.55, w: 0.7, h: 0.7, rectRadius: 0.12, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: "logo" });
  s.addText("{ }", { x: 0.6, y: 0.55, w: 0.7, h: 0.7, fontSize: 20, bold: true, color: C.background1, fontFace: "Courier New", align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: "logo-text" });
  s.addText("Language Creator AI", { x: 1.45, y: 0.6, w: 6, h: 0.6, fontSize: 18, color: C.accent2, bold: true, valign: "middle", margin: 0, isTextBox: true, objectName: "app-name" });
  s.addText("Ember: Designing and Building a Programming Language with AI", { placeholder: "title" });
  s.addText([
    { text: STUDENT, options: { bold: true, color: "FFFFFF", breakLine: true } },
    { text: "CMPSC 460 - Principles of Programming Languages", options: { breakLine: true } },
    { text: "Interactive website  ·  Python & DrRacket interpreters  ·  Arithmetic calculator" },
  ], { placeholder: "body" });
  s.addNotes("Introduce yourself and the project: a website that guides language design through 11 components, and Ember, the language I designed and implemented with working interpreters in Python and Racket.");
}

// 2. Introduction to Ember
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Introduction" });
  s.addText("Introducing Ember", { placeholder: "title" });
  labeled(s, "Goal", "A small, readable language for beginners: plain-English keywords, one statement per line, blocks closed with end, and clear error messages with line numbers.", 0.5, 1.15, 4.4, 1.25, 14);
  const stats = [["11", "language components designed"], ["3", "interpreters: Python, Racket, JavaScript"], ["24", "unit tests passing"]];
  stats.forEach(([n, label], i) => {
    const y = 2.55 + i * 0.82;
    s.addText(n, { x: 0.5, y, w: 1.0, h: 0.7, fontSize: 36, bold: true, color: C.accent1, fontFace: THEME.headFontFace, valign: "middle", margin: 0, isTextBox: true, objectName: nm("stat") });
    s.addText(label, { x: 1.55, y, w: 3.3, h: 0.7, fontSize: 14, color: C.text1, valign: "middle", margin: 0, isTextBox: true, objectName: nm("stat-label") });
  });
  image(s, "01_home.png", 5.15, 1.15, 4.35, 2.72, { alt: "Language Creator AI home page" });
  s.addText("Language Creator AI home page: name the language, choose Python or DrRacket, then design 11 stages.", { x: 5.15, y: 3.95, w: 4.35, h: 0.6, fontSize: 11, color: C.accent5, italic: true, margin: 0, valign: "top", isTextBox: true, objectName: "caption" });
  s.addNotes("Ember is the language. Language Creator AI is the website used to design it; it generates the interpreter. All three implementations produce identical output on the same test programs.");
}

// 3-13. Components
const COMPONENTS = [
  {
    title: "Lexical Structure",
    means: "How characters are grouped into tokens: keywords, identifiers, literals, operators.",
    design: ["Keywords: let show if then elif else end while do for func return try catch throw", "Identifiers: letter or _ then letters, digits, _ (case-sensitive)", "Literals: 20, 3.75, \"text\" with \\n \\t escapes; true false nil", "Comments start with # and are discarded"],
    code: "# KEYWORD IDENT OP NUMBER\nlet number1 = 20\nshow \"Hi\\tthere\"\n\n# python ember.py --tokens\n  4  KEYWORD  'let'\n  4  IDENT    'number1'\n  4  OP       '='\n  4  NUMBER   20",
    status: "Implemented", ok: true,
    notes: "The Lexer class scans the source once, producing tokens with line numbers. The --tokens flag shows them. Keyword spellings come from a configuration table, which is how the website can rename keywords.",
  },
  {
    title: "Syntax",
    means: "The grammar rules that decide which token sequences form valid statements and expressions.",
    design: ["One statement per line (or separated by ;)", "Blocks open with then / do / a function header and close with end", "Precedence: or < and < not < comparison < + - < * / % < unary -", "Recursive-descent parser builds an AST (see Technical Manual EBNF)"],
    code: "if number1 > number2 then\n    show \"first is bigger\"\nend\n\nshow 2 + 3 * 4      # 14\nshow (2 + 3) * 4    # 20",
    status: "Implemented", ok: true,
    notes: "Each grammar rule is one parser method. Precedence is encoded by which method calls which. Errors like a missing end report the line: SyntaxError: missing 'end' to close block.",
  },
  {
    title: "Semantics",
    means: "The meaning of each construct: what actually happens when it runs.",
    design: ["Tree-walking interpreter: each AST node is evaluated in order", "Eager, left-to-right evaluation; and/or short-circuit", "int / int = int truncated toward zero (20 / 5 = 4, 7 / 2 = 3)", "Only false and nil are falsy"],
    code: "show 7 / 2          # 3\nshow 7.0 / 2        # 3.5\nshow -7 / 2         # -3\nshow false and 1/0  # false\n# right side never runs",
    status: "Implemented", ok: true,
    notes: "Integer division was chosen deliberately so the calculator prints Division: 4, matching the required output. Short-circuiting means the division by zero on the right is never evaluated.",
  },
  {
    title: "Data Types",
    means: "The kinds of values a program can manipulate and when types are checked.",
    design: ["int, float, string, bool, nil, list (functions are values too)", "Dynamic, strong typing: checked at run time", "\"a\" * 3 is a TypeError; string + value concatenates", "type(x) returns the type name"],
    code: "let age = 21          # int\nlet gpa = 3.75        # float\nlet name = \"Ada\"      # string\nlet ok = true         # bool\nlet s = [90, 85]      # list\nshow type(gpa), \"Age: \" + age\n# float Age: 21",
    status: "Implemented  ·  static typing: design only", ok: true,
    notes: "Ember values map onto host-language values. Static type annotations were considered on the website but kept as a design idea.",
  },
  {
    title: "Variables and Scope",
    means: "How names are declared and bound to values, and where they are visible.",
    design: ["Declare with let; reassign with name = value", "Using or assigning an undeclared name is a NameError", "Block (lexical) scope: every if, loop and function body is a new scope", "Inner blocks can shadow outer names"],
    code: "let x = \"global\"\nif true then\n    let x = \"inner\"\n    show x        # inner\nend\nshow x            # global\n\ny = 5\n# NameError: cannot assign to\n#   'y' before it is declared",
    status: "Implemented", ok: true,
    notes: "Scopes are a chain of Environment objects. Lookup walks outward through parents. Requiring let catches typos that would silently create new variables in other languages.",
  },
  {
    title: "Operators",
    means: "Symbols that combine values: arithmetic, comparison and logical.",
    design: ["Arithmetic: + - * / %   (+ also joins strings and lists)", "Comparison: == != < <= > >=", "Logical: and or not  (also && || !)", "Standard precedence, left-associative"],
    code: "show 7 + 3, 7 - 3, 7 * 3\n# 10 4 21\nshow 7 / 2, 7 % 3\n# 3 1\nshow 7 > 3, 7 == 7, 3 != 3\n# true true false\nshow true and not false\n# true",
    status: "Implemented", ok: true,
    notes: "Comparisons only work between two numbers or two strings; anything else raises a TypeError. Numbers compare by value, so 1 == 1.0 is true.",
  },
  {
    title: "Control Flow",
    means: "Constructs that change the default top-to-bottom execution order.",
    design: ["Selection: if ... then ... elif ... else ... end", "Loops: while cond do ... end", "Counted loop: for i in 1 to 5 do ... end (inclusive)", "break exits the innermost loop"],
    code: "let total = 0\nfor i in 1 to 5 do\n    total = total + i\nend\nif total > 10 then\n    show \"big\", total\nelse\n    show \"small\"\nend\n# big 15",
    status: "Implemented  ·  match/case: design only", ok: true,
    notes: "The DrRacket version implements if/elif/else and while; for and break are in the Python version.",
  },
  {
    title: "Functions",
    means: "Named, reusable code with parameters and return values.",
    design: ["func name(params) ... end; return value", "Argument count must match (else TypeError)", "No return gives nil; recursion allowed", "First-class closures capture their defining scope"],
    code: "func add(a, b)\n    return a + b\nend\nfunc factorial(n)\n    if n <= 1 then\n        return 1\n    end\n    return n * factorial(n - 1)\nend\nshow add(20, 5), factorial(5)\n# 25 120",
    status: "Implemented", ok: true,
    notes: "Each call creates a new Environment whose parent is the function's closure environment, which is what makes closures and recursion work. Return is implemented with an internal exception.",
  },
  {
    title: "Memory Management",
    means: "How memory for values, scopes and calls is allocated and reclaimed.",
    design: ["Values and environments are heap objects of the host language", "Unreachable objects are freed by the host garbage collector (Python / Racket)", "Closures keep their scope alive while referenced", "Call depth limited to 200 - StackOverflow error"],
    code: "func forever(n)\n    return forever(n + 1)\nend\ntry\n    forever(0)\ncatch e\n    show e\nend\n# StackOverflow: more than\n#   200 nested calls",
    status: "Implemented via host GC  ·  manual free: design only", ok: true,
    notes: "Be honest here: Ember does not implement its own collector; it relies on Python's reference counting and cycle collector (or Racket's GC). The depth limit is Ember's own protection.",
  },
  {
    title: "Libraries",
    means: "Built-in functions and reusable code shipped with the language.",
    design: ["16 built-ins: len str int float type abs max min pow round sqrt push pop upper lower ask", "Built-ins validate arguments (TypeError / ValueError)", "Modules with a use statement: design only"],
    code: "let scores = [90, 85, 77]\npush(scores, 100)\nshow len(scores), max(90, 100)\n# 4 100\nshow sqrt(144), upper(\"ember\")\n# 12.0 EMBER\nshow int(\"42\") + 1\n# 43",
    status: "Implemented  ·  modules: design only", ok: true,
    notes: "The DrRacket subset has 7 built-ins (type, str, abs, sqrt, max, min, int).",
  },
  {
    title: "Error Handling",
    means: "Detecting programming errors and recovering from them.",
    design: ["Before running: LexError, SyntaxError", "At run time: NameError, TypeError, ValueError, IndexError, DivisionByZero, StackOverflow", "Reports kind, message and line number", "try ... catch err ... end; throw \"message\""],
    code: "let number2 = 0\ntry\n    show 20 / number2\ncatch err\n    show \"Caught:\", err\nend\n# Caught: DivisionByZero:\n#   cannot divide 20 by zero",
    status: "Implemented", ok: true,
    notes: "Every problem becomes an EmberError(kind, message, line). Uncaught errors print 'Error [line N] Kind: message' and exit with status 1.",
  },
];

pres.addSection({ title: "Language components" });
COMPONENTS.forEach((c, i) => {
  const s = pres.addSlide({ masterName: "COMPONENT", sectionTitle: "Language components" });
  numberBadge(s, i + 1);
  s.addText(c.title, { placeholder: "title" });
  labeled(s, "What it means", c.means, 0.5, 1.15, 4.9, 0.85, 15);
  labeled(s, "How it is designed in Ember", c.design, 0.5, 2.08, 4.9, 2.45, 14);
  statusPill(s, c.status, c.ok, 0.5, 4.62, Math.min(4.9, 1.3 + c.status.length * 0.075));
  codeBox(s, c.code, 5.6, 1.15, 3.9, 3.82, { label: "example.emb", size: 12.5 });
  s.addNotes(c.notes);
});

// 14. Calculator
pres.addSection({ title: "Implementation" });
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Implementation" });
  s.addText("Arithmetic Calculator: Code and Output", { placeholder: "title" });
  codeBox(s, fs.readFileSync(path.join(ROOT, "interpreter/examples/calculator.emb"), "utf8").trim().split("\n").filter((l, i) => i !== 1).join("\n"), 0.5, 1.15, 5.2, 3.0, { label: "calculator.emb", size: 12 });
  codeBox(s, "Addition: 25\nSubtraction: 15\nMultiplication: 100\nDivision: 4", 6.0, 1.15, 3.5, 1.55, { label: "output (python ember.py)", output: true, size: 13 });
  codeBox(s, "Caught an error -> DivisionByZero:\n  cannot divide 20 by zero\nError [line 28] DivisionByZero:\n  cannot divide 20 by zero", 6.0, 2.85, 3.5, 1.3, { label: "division by zero test", output: true, size: 10.5 });
  s.addText([
    { text: "number1 = 20, number2 = 5. ", options: { bold: true } },
    { text: "Same output from the Python, DrRacket and in-browser interpreters. Division by zero is caught with try/catch, or stops the program with the line number." },
  ], { x: 0.5, y: 4.3, w: 9.0, h: 0.75, fontSize: 13, color: C.text1, margin: 0, valign: "top", isTextBox: true, objectName: "calc-caption" });
  s.addNotes("Demo live: python ember.py examples/calculator.emb, then examples/division_by_zero.emb. Integer division gives exactly 4 as required. Screenshots of terminal runs are in the appendix.");
}

// 15. Conclusions and AI assistance
pres.addSection({ title: "Conclusions" });
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Conclusions" });
  s.addText("Conclusions and AI Assistance", { placeholder: "title" });
  const cols = [
    ["What I built", ["Language Creator AI: interactive 11-stage designer, playground, generator, manuals", "Ember interpreters in Python (full) and DrRacket (core)", "Calculator and division-by-zero tests verified"]],
    ["How AI helped", ["Claude Code drafted the interpreter, website and tests from my prompts", "Documented lexer, parser and scope design in comments and manuals", "Generated test programs used to compare three implementations"]],
    ["What I learned", ["Syntax vs. semantics is a real separation in code", "Scope is just a chain of environments", "AI output must be tested: several bugs only appeared when I ran it"]],
  ];
  cols.forEach(([head, items], i) => {
    const x = 0.5 + i * 3.08;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.15, w: 2.85, h: 3.85, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: C.background2 }, objectName: nm("col-bg") });
    s.addText(head, { x: x + 0.2, y: 1.3, w: 2.45, h: 0.4, fontSize: 17, bold: true, color: C.accent1, fontFace: THEME.headFontFace, margin: 0, isTextBox: true, objectName: nm("col-head") });
    s.addText(items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })),
      { x: x + 0.2, y: 1.8, w: 2.5, h: 3.1, fontSize: 13, color: C.text1, valign: "top", margin: 0, paraSpaceAfter: 8, isTextBox: true, objectName: nm("col-body") });
  });
  s.addNotes("Summarise what was built, how Claude Code helped, and the lessons learned. Prompts and limitations are on slide 18 and in AI_REFLECTION.md.");
}

// ---------------------------------------------------------------- appendix
pres.addSection({ title: "Appendix" });
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Appendix" });
  s.addText("Appendix: The Language Creator AI Website", { placeholder: "title" });
  const shots = [["02_stage1_lexical.png", "Stage view: explanation, suggestions, questions, progress bar, Design Assistant"], ["12_assistant_design_only_warning.png", "Assistant flags design-only choices"], ["13_playground_custom_nova.png", "Playground running a custom language (Nova)"], ["09_generate.png", "Generate: download interpreter, programs, spec (.zip)"]];
  shots.forEach(([f, cap], i) => {
    const x = 0.5 + (i % 2) * 4.55, y = 1.1 + Math.floor(i / 2) * 2.05;
    image(s, f, x, y, 3.0, 1.875, { alt: cap, sizing: f === "09_generate.png" ? { type: "crop", w: 3.0, h: 1.875 } : undefined });
    s.addText(cap, { x: x + 3.12, y, w: 1.35, h: 1.875, fontSize: 11, color: C.text1, valign: "middle", margin: 0, isTextBox: true, objectName: nm("cap") });
  });
  s.addNotes("Show the website live: load the Ember sample, step through a stage, change a keyword, run it in the Playground, then download the ZIP.");
}
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Appendix" });
  s.addText("Appendix: Execution Screenshots", { placeholder: "title" });
  image(s, "terminal_calculator.png", 0.5, 1.1, 4.3, 2.17, { alt: "Terminal: calculator output" });
  image(s, "terminal_division_by_zero.png", 0.5, 3.45, 4.3, 0.93, { alt: "Terminal: division by zero" });
  image(s, "terminal_racket.png", 5.2, 1.1, 4.3, 1.53, { alt: "Terminal: DrRacket interpreter" });
  s.addText("Left: Python interpreter running calculator.emb and division_by_zero.emb. Right: the DrRacket interpreter producing the same output. Unit tests: 24 run, OK (see screenshots/terminal_tests.png).", { x: 5.2, y: 2.9, w: 4.3, h: 1.4, fontSize: 13, color: C.text1, margin: 0, valign: "top", isTextBox: true, objectName: "exec-text" });
  s.addText("All output captured from real runs.", { x: 0.5, y: 4.62, w: 4.5, h: 0.5, fontSize: 11, italic: true, color: C.accent5, margin: 0, isTextBox: true, objectName: "exec-cap" });
  s.addNotes("All screenshots are real output captured from the interpreters.");
}
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Appendix" });
  s.addText("Appendix: AI Prompts and Limitations", { placeholder: "title" });
  labeled(s, "Prompts used", [
    "\"Here is my CMPSC 460 assignment [full text]. Build the website, the interpreter in Python or DrRacket, the calculator program, the PowerPoint and the instructions.\"",
    "\"just give me all the deliverables in this chat, and my name is nnamdi hill\"",
    "\"remove draft note and finish reflection for me\"",
  ], 0.5, 1.15, 4.4, 3.9, 13);
  labeled(s, "Incorrect AI output I caught by testing", [
    "Racket interpreter printed #t / #f after each run - wrapped the call in (void ...)",
    "Token listing showed '\\\\n' instead of '\\n' - fixed the token value",
    "Mobile layout overflowed and a hidden panel appeared - CSS grid min-width and [hidden] rule fixed",
    "JavaScript has one number type, so 7 / 2 risked printing 3.5 - floats are boxed and outputs compared across all three interpreters",
  ], 5.1, 1.15, 4.4, 3.9, 13);
  s.addNotes("Prompt 1 was the full assignment text; prompts 2 and 3 were follow-ups. Every limitation listed was found by running the code or inspecting screenshots, not by reading the code.");
}
{
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Appendix" });
  s.addText("Appendix: How to Run", { placeholder: "title" });
  codeBox(s, "# Website: open website/index.html in a browser\n#   (no server or internet needed)\n\n# Python interpreter\ncd interpreter\npython ember.py examples/calculator.emb\npython ember.py examples/division_by_zero.emb\npython ember.py --tokens examples/calculator.emb\npython ember.py              # REPL\npython -m unittest discover tests\n\n# DrRacket: open interpreter/ember.rkt, press Run\nracket ember.rkt examples/calculator.emb", 0.5, 1.15, 9.0, 3.85, { label: "README.md", size: 12 });
  s.addNotes("Requirements: Python 3.8+ (standard library only), Racket 8+ for the DrRacket version, any modern browser.");
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
