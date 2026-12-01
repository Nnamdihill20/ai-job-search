/*
 * ember.js - JavaScript port of the Ember interpreter (ember.py) for the
 * in-browser Playground. Same pipeline: Lexer -> Parser (AST) -> Interpreter.
 * The language configuration (keyword spellings, comment marker, division
 * rule) comes from the user's design choices on the website.
 */
(function (global) {
  "use strict";

  const DEFAULT_CONFIG = {
    name: "Ember",
    extension: ".emb",
    keywords: { let: "let", show: "show", func: "func", end: "end", try: "try", catch: "catch" },
    comment: "#",
    intDivision: true,
  };
  const FIXED_KEYWORDS = ["if", "then", "elif", "else", "while", "do", "for", "in", "to",
    "return", "throw", "break", "and", "or", "not", "true", "false", "nil"];
  const OPERATORS = ["==", "!=", "<=", ">=", "&&", "||", "+", "-", "*", "/", "%", "<", ">",
    "=", "!", "(", ")", "[", "]", ",", ";"];
  const MAX_CALL_DEPTH = 200;

  // ---------------------------------------------------------------- errors
  class EmberError extends Error {
    constructor(kind, message, line) {
      super(message);
      this.kind = kind;
      this.msg = message;
      this.line = line || null;
    }
    toString() {
      return (this.line ? `[line ${this.line}] ` : "") + `${this.kind}: ${this.msg}`;
    }
  }

  // Floats are boxed so that 7 / 2 (ints) and 7.0 / 2 (float) behave differently.
  class Float {
    constructor(v) { this.v = v; }
  }
  const isNum = (v) => typeof v === "number" || v instanceof Float;
  const numVal = (v) => (v instanceof Float ? v.v : v);

  // ---------------------------------------------------------------- lexer
  function tokenize(src, cfg) {
    const kwMap = {};
    for (const [canon, spelling] of Object.entries(cfg.keywords)) kwMap[spelling] = canon;
    for (const k of FIXED_KEYWORDS) if (!(k in kwMap)) kwMap[k] = k;
    const tokens = [];
    let i = 0, line = 1, depth = 0;
    const isDigit = (c) => c >= "0" && c <= "9";
    const isAlpha = (c) => /[A-Za-z_]/.test(c);
    while (i < src.length) {
      const c = src[i];
      if (src.startsWith(cfg.comment, i)) {
        while (i < src.length && src[i] !== "\n") i++;
      } else if (c === "\n") {
        if (depth === 0) tokens.push({ type: "NEWLINE", value: "\n", line });
        line++; i++;
      } else if (c === " " || c === "\t" || c === "\r") {
        i++;
      } else if (isDigit(c)) {
        let j = i;
        while (isDigit(src[j] || "")) j++;
        if (src[j] === "." && isDigit(src[j + 1] || "")) {
          j++;
          while (isDigit(src[j] || "")) j++;
          tokens.push({ type: "NUMBER", value: new Float(parseFloat(src.slice(i, j))), line });
        } else {
          tokens.push({ type: "NUMBER", value: parseInt(src.slice(i, j), 10), line });
        }
        i = j;
      } else if (c === '"') {
        let j = i + 1, out = "";
        const esc = { n: "\n", t: "\t", '"': '"', "\\": "\\" };
        for (;;) {
          const ch = src[j];
          if (ch === undefined || ch === "\n") throw new EmberError("LexError", "unterminated string literal", line);
          j++;
          if (ch === '"') break;
          if (ch === "\\") {
            const e = src[j++];
            if (!(e in esc)) throw new EmberError("LexError", `unknown escape \\${e}`, line);
            out += esc[e];
          } else out += ch;
        }
        tokens.push({ type: "STRING", value: out, line });
        i = j;
      } else if (isAlpha(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j);
        if (Object.prototype.hasOwnProperty.call(kwMap, word)) tokens.push({ type: "KEYWORD", value: kwMap[word], text: word, line });
        else tokens.push({ type: "IDENT", value: word, line });
        i = j;
      } else {
        const op = OPERATORS.find((o) => src.startsWith(o, i));
        if (!op) throw new EmberError("LexError", `unexpected character '${c}'`, line);
        if (op === "(" || op === "[") depth++;
        else if (op === ")" || op === "]") depth = Math.max(0, depth - 1);
        tokens.push({ type: "OP", value: op, line });
        i += op.length;
      }
    }
    tokens.push({ type: "NEWLINE", value: "\n", line });
    tokens.push({ type: "EOF", value: null, line });
    return tokens;
  }

  // ---------------------------------------------------------------- parser
  function parse(tokens, cfg) {
    let p = 0;
    const tok = () => tokens[p];
    const spell = (k) => cfg.keywords[k] || k;
    const shown = (t) => t.type === "KEYWORD" ? spell(t.value)
      : t.type === "NEWLINE" ? "end of line" : t.type === "EOF" ? "end of file"
      : (t.value instanceof Float ? String(t.value.v) : String(t.value));
    const at = (type, value) => tok().type === type && (value === undefined || tok().value === value);
    const atKw = (...names) => tok().type === "KEYWORD" && names.includes(tok().value);
    const advance = () => tokens[p++];
    const fail = (msg, line) => { throw new EmberError("SyntaxError", msg, line || tok().line); };
    const expect = (type, value, what) => {
      if (at(type, value)) return advance();
      const exp = what || `'${type === "KEYWORD" ? spell(value) : (value || type)}'`;
      fail(`expected ${exp} but found '${shown(tok())}'`);
    };
    const skipSeps = () => { while (at("NEWLINE") || at("OP", ";")) advance(); };
    const endStatement = () => {
      if (at("NEWLINE") || at("OP", ";") || at("EOF")) skipSeps();
      else if (!atKw("end", "else", "elif", "catch")) fail(`unexpected '${shown(tok())}' after statement`);
    };
    const block = (...terms) => {
      skipSeps();
      const body = [];
      while (!atKw(...terms)) {
        if (at("EOF")) fail(`missing ${terms.map((t) => `'${spell(t)}'`).join(" or ")} to close block`);
        body.push(statement());
      }
      return body;
    };
    const commaList = (item) => {
      const out = [item()];
      while (at("OP", ",")) { advance(); out.push(item()); }
      return out;
    };
    const name = (what) => expect("IDENT", undefined, what).value;

    function statement() {
      const t = tok(), line = t.line;
      let node;
      if (t.type === "KEYWORD" && t.value === "let") {
        advance(); const n = name("a variable name"); expect("OP", "=");
        node = { kind: "Let", line, name: n, value: expression() };
      } else if (atKw("show")) {
        advance(); node = { kind: "Show", line, values: commaList(expression) };
      } else if (atKw("if")) {
        advance();
        const branches = [];
        let cond = expression(); expect("KEYWORD", "then");
        branches.push([cond, block("elif", "else", "end")]);
        while (atKw("elif")) {
          advance(); cond = expression(); expect("KEYWORD", "then");
          branches.push([cond, block("elif", "else", "end")]);
        }
        let otherwise = null;
        if (atKw("else")) { advance(); otherwise = block("end"); }
        expect("KEYWORD", "end");
        node = { kind: "If", line, branches, otherwise };
      } else if (atKw("while")) {
        advance(); const cond = expression(); expect("KEYWORD", "do");
        const body = block("end"); expect("KEYWORD", "end");
        node = { kind: "While", line, cond, body };
      } else if (atKw("for")) {
        advance(); const v = name("a loop variable"); expect("KEYWORD", "in");
        const start = expression(); expect("KEYWORD", "to"); const stop = expression();
        expect("KEYWORD", "do"); const body = block("end"); expect("KEYWORD", "end");
        node = { kind: "For", line, var: v, start, stop, body };
      } else if (atKw("func")) {
        advance(); const n = name("a function name"); expect("OP", "(");
        const params = at("OP", ")") ? [] : commaList(() => name("a parameter name"));
        expect("OP", ")"); const body = block("end"); expect("KEYWORD", "end");
        node = { kind: "Func", line, name: n, params, body };
      } else if (atKw("return")) {
        advance();
        const value = (at("NEWLINE") || at("OP", ";") || atKw("end")) ? null : expression();
        node = { kind: "Return", line, value };
      } else if (atKw("try")) {
        advance(); const body = block("catch"); expect("KEYWORD", "catch");
        const errName = name("an error variable name"); const handler = block("end");
        expect("KEYWORD", "end");
        node = { kind: "Try", line, body, errName, handler };
      } else if (atKw("throw")) {
        advance(); node = { kind: "Throw", line, value: expression() };
      } else if (atKw("break")) {
        advance(); node = { kind: "Break", line };
      } else {
        const target = expression();
        if (at("OP", "=")) {
          advance();
          if (target.kind !== "Var" && target.kind !== "Index") fail("invalid assignment target", line);
          node = { kind: "Assign", line, target, value: expression() };
        } else node = { kind: "ExprStmt", line, expr: target };
      }
      endStatement();
      return node;
    }

    const expression = () => orExpr();
    function orExpr() {
      let left = andExpr();
      while (atKw("or") || at("OP", "||")) { const line = advance().line; left = { kind: "Logical", line, op: "or", left, right: andExpr() }; }
      return left;
    }
    function andExpr() {
      let left = notExpr();
      while (atKw("and") || at("OP", "&&")) { const line = advance().line; left = { kind: "Logical", line, op: "and", left, right: notExpr() }; }
      return left;
    }
    function notExpr() {
      if (atKw("not") || at("OP", "!")) { const line = advance().line; return { kind: "Unary", line, op: "not", operand: notExpr() }; }
      return level(["==", "!=", "<", "<=", ">", ">="], () => level(["+", "-"], () => level(["*", "/", "%"], unary)));
    }
    function level(ops, next) {
      let left = next();
      while (tok().type === "OP" && ops.includes(tok().value)) {
        const op = advance();
        left = { kind: "Binary", line: op.line, op: op.value, left, right: next() };
      }
      return left;
    }
    function unary() {
      if (at("OP", "-")) { const line = advance().line; return { kind: "Unary", line, op: "-", operand: unary() }; }
      let expr = primary();
      for (;;) {
        if (at("OP", "(")) {
          const line = advance().line;
          const args = at("OP", ")") ? [] : commaList(expression);
          expect("OP", ")");
          expr = { kind: "Call", line, callee: expr, args };
        } else if (at("OP", "[")) {
          const line = advance().line; const index = expression(); expect("OP", "]");
          expr = { kind: "Index", line, target: expr, index };
        } else return expr;
      }
    }
    function primary() {
      const t = tok();
      if (t.type === "NUMBER" || t.type === "STRING") { advance(); return { kind: "Literal", line: t.line, value: t.value }; }
      if (t.type === "KEYWORD" && ["true", "false", "nil"].includes(t.value)) {
        advance(); return { kind: "Literal", line: t.line, value: t.value === "true" ? true : t.value === "false" ? false : null };
      }
      if (t.type === "IDENT") { advance(); return { kind: "Var", line: t.line, name: t.value }; }
      if (at("OP", "(")) { advance(); const e = expression(); expect("OP", ")"); return e; }
      if (at("OP", "[")) {
        advance(); const items = at("OP", "]") ? [] : commaList(expression); expect("OP", "]");
        return { kind: "List", line: t.line, items };
      }
      fail(`expected an expression but found '${shown(t)}'`, t.line);
    }

    skipSeps();
    const body = [];
    while (!at("EOF")) body.push(statement());
    return { kind: "Program", line: 1, body };
  }

  // ---------------------------------------------------------------- values
  function typeName(v) {
    if (v === null || v === undefined) return "nil";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number") return "int";
    if (v instanceof Float) return "float";
    if (typeof v === "string") return "string";
    if (Array.isArray(v)) return "list";
    return "function";
  }
  function floatText(x) {
    if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1);
    return String(x);
  }
  function toText(v, quote) {
    if (v === null || v === undefined) return "nil";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (v instanceof Float) return floatText(v.v);
    if (typeof v === "string") return quote ? `"${v}"` : v;
    if (Array.isArray(v)) return "[" + v.map((x) => toText(x, true)).join(", ") + "]";
    if (v && v.isFunction) return `<function ${v.name}>`;
    return String(v);
  }
  const truthy = (v) => !(v === null || v === undefined || v === false);

  class Env {
    constructor(parent) { this.vars = new Map(); this.parent = parent || null; }
    declare(n, v, line) {
      if (this.vars.has(n)) throw new EmberError("NameError", `'${n}' is already declared in this scope`, line);
      this.vars.set(n, v);
    }
    find(n) { let e = this; while (e) { if (e.vars.has(n)) return e; e = e.parent; } return null; }
    lookup(n, line) {
      const e = this.find(n);
      if (!e) throw new EmberError("NameError", `'${n}' is not defined`, line);
      return e.vars.get(n);
    }
    assign(n, v, line, letWord) {
      const e = this.find(n);
      if (!e) throw new EmberError("NameError", `cannot assign to '${n}' before it is declared with '${letWord}'`, line);
      e.vars.set(n, v);
    }
  }

  // ---------------------------------------------------------------- library
  function makeBuiltins(io) {
    const need = (c, kind, msg) => { if (!c) throw new EmberError(kind, msg); };
    const nums = (name, f) => (...a) => { a.forEach((x) => need(isNum(x), "TypeError", `${name}() needs numbers, got ${typeName(x)}`)); return f(...a); };
    const wrapNum = (x, wasFloat) => (wasFloat ? new Float(x) : x);
    const b = (name, arity, fn) => ({ isFunction: true, builtin: true, name, arity, fn });
    return {
      len: b("len", [1, 1], (v) => { need(typeof v === "string" || Array.isArray(v), "TypeError", `len() needs a string or list, not ${typeName(v)}`); return v.length; }),
      str: b("str", [1, 1], (v) => toText(v)),
      int: b("int", [1, 1], (v) => {
        if (isNum(v)) return Math.trunc(numVal(v));
        if (typeof v === "string" && /^\s*-?\d+\s*$/.test(v)) return parseInt(v, 10);
        throw new EmberError(typeof v === "string" ? "ValueError" : "TypeError", `cannot convert ${toText(v, true)} to int`);
      }),
      float: b("float", [1, 1], (v) => {
        if (isNum(v)) return new Float(numVal(v));
        if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) return new Float(Number(v));
        throw new EmberError("ValueError", `cannot convert ${toText(v, true)} to float`);
      }),
      type: b("type", [1, 1], typeName),
      abs: b("abs", [1, 1], nums("abs", (x) => wrapNum(Math.abs(numVal(x)), x instanceof Float))),
      max: b("max", [1, 99], nums("max", (...a) => a.reduce((m, x) => (numVal(x) > numVal(m) ? x : m)))),
      min: b("min", [1, 99], nums("min", (...a) => a.reduce((m, x) => (numVal(x) < numVal(m) ? x : m)))),
      pow: b("pow", [2, 2], nums("pow", (x, y) => { const r = Math.pow(numVal(x), numVal(y)); return (x instanceof Float || y instanceof Float || numVal(y) < 0) ? new Float(r) : r; })),
      round: b("round", [1, 1], nums("round", (x) => Math.round(numVal(x)))),
      sqrt: b("sqrt", [1, 1], (x) => { need(isNum(x), "TypeError", "sqrt() needs a number"); need(numVal(x) >= 0, "ValueError", "sqrt() of a negative number"); return new Float(Math.sqrt(numVal(x))); }),
      push: b("push", [2, 2], (l, x) => { need(Array.isArray(l), "TypeError", "push() needs a list"); l.push(x); return l; }),
      pop: b("pop", [1, 1], (l) => { need(Array.isArray(l), "TypeError", "pop() needs a list"); need(l.length > 0, "IndexError", "pop() from an empty list"); return l.pop(); }),
      upper: b("upper", [1, 1], (s) => toText(s).toUpperCase()),
      lower: b("lower", [1, 1], (s) => toText(s).toLowerCase()),
      ask: b("ask", [0, 1], (q) => (io.ask ? io.ask(q === undefined ? "" : toText(q)) : "")),
    };
  }

  // ---------------------------------------------------------------- interpreter
  const RETURN = Symbol("return"), BREAK = Symbol("break");

  function run(source, cfgIn, io) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, cfgIn || {});
    io = io || {};
    const out = io.out || ((s) => console.log(s));
    const program = parse(tokenize(source, cfg), cfg);
    const globals = new Env();
    for (const [n, f] of Object.entries(makeBuiltins(io))) globals.vars.set(n, f);
    let depth = 0, steps = 0;
    const maxSteps = io.maxSteps || 2000000;

    const execBlock = (stmts, env) => { for (const s of stmts) exec(s, env); };

    function exec(n, env) {
      if (++steps > maxSteps) throw new EmberError("TimeoutError", "program ran too long (possible infinite loop)", n.line);
      switch (n.kind) {
        case "Let": env.declare(n.name, evaluate(n.value, env), n.line); break;
        case "Assign": {
          const v = evaluate(n.value, env);
          if (n.target.kind === "Var") env.assign(n.target.name, v, n.line, cfg.keywords.let);
          else {
            const l = evaluate(n.target.target, env);
            l[checkIndex(l, evaluate(n.target.index, env), n.line)] = v;
          }
          break;
        }
        case "Show": out(n.values.map((v) => toText(evaluate(v, env))).join(" ")); break;
        case "If": {
          for (const [c, body] of n.branches) {
            if (truthy(evaluate(c, env))) { execBlock(body, new Env(env)); return; }
          }
          if (n.otherwise) execBlock(n.otherwise, new Env(env));
          break;
        }
        case "While":
          try { while (truthy(evaluate(n.cond, env))) execBlock(n.body, new Env(env)); }
          catch (e) { if (e !== BREAK) throw e; }
          break;
        case "For": {
          const a = evaluate(n.start, env), b = evaluate(n.stop, env);
          if (typeof a !== "number" || typeof b !== "number") throw new EmberError("TypeError", "for-loop bounds must be integers", n.line);
          try {
            for (let i = a; i <= b; i++) { const e = new Env(env); e.declare(n.var, i, n.line); execBlock(n.body, e); }
          } catch (e) { if (e !== BREAK) throw e; }
          break;
        }
        case "Func": env.declare(n.name, { isFunction: true, name: n.name, params: n.params, body: n.body, closure: env }, n.line); break;
        case "Return": throw { [RETURN]: true, value: n.value ? evaluate(n.value, env) : null };
        case "Break": throw BREAK;
        case "Throw": throw new EmberError("UserError", toText(evaluate(n.value, env)), n.line);
        case "Try":
          try { execBlock(n.body, new Env(env)); }
          catch (e) {
            if (!(e instanceof EmberError)) throw e;
            const h = new Env(env);
            h.declare(n.errName, `${e.kind}: ${e.msg}`, n.line);
            execBlock(n.handler, h);
          }
          break;
        case "ExprStmt": evaluate(n.expr, env); break;
        default: throw new EmberError("InternalError", `unknown statement ${n.kind}`, n.line);
      }
    }

    function evaluate(n, env) {
      switch (n.kind) {
        case "Literal": return n.value;
        case "Var": return env.lookup(n.name, n.line);
        case "List": return n.items.map((x) => evaluate(x, env));
        case "Unary": {
          const v = evaluate(n.operand, env);
          if (n.op === "not") return !truthy(v);
          if (!isNum(v)) throw new EmberError("TypeError", `cannot negate a ${typeName(v)}`, n.line);
          return v instanceof Float ? new Float(-v.v) : -v;
        }
        case "Logical": {
          const l = evaluate(n.left, env);
          if (n.op === "and") return truthy(l) ? evaluate(n.right, env) : l;
          return truthy(l) ? l : evaluate(n.right, env);
        }
        case "Binary": return binary(n.op, evaluate(n.left, env), evaluate(n.right, env), n.line);
        case "Index": {
          const t = evaluate(n.target, env);
          return t[checkIndex(t, evaluate(n.index, env), n.line)];
        }
        case "Call": return call(evaluate(n.callee, env), n.args.map((a) => evaluate(a, env)), n.line);
        default: throw new EmberError("InternalError", `unknown expression ${n.kind}`, n.line);
      }
    }

    function equal(a, b) {
      if (isNum(a) && isNum(b)) return numVal(a) === numVal(b);
      return typeName(a) === typeName(b) && (a === b || (a === null && b === null));
    }

    function binary(op, a, b, line) {
      if (op === "==") return equal(a, b);
      if (op === "!=") return !equal(a, b);
      if (op === "+" && (typeof a === "string" || typeof b === "string")) return toText(a) + toText(b);
      if (op === "+" && Array.isArray(a) && Array.isArray(b)) return a.concat(b);
      if (["<", "<=", ">", ">="].includes(op)) {
        let x, y;
        if (isNum(a) && isNum(b)) { x = numVal(a); y = numVal(b); }
        else if (typeof a === "string" && typeof b === "string") { x = a; y = b; }
        else throw new EmberError("TypeError", `cannot compare ${typeName(a)} and ${typeName(b)} with '${op}'`, line);
        return op === "<" ? x < y : op === "<=" ? x <= y : op === ">" ? x > y : x >= y;
      }
      if (!(isNum(a) && isNum(b))) throw new EmberError("TypeError", `operator '${op}' needs numbers, got ${typeName(a)} and ${typeName(b)}`, line);
      const fl = a instanceof Float || b instanceof Float;
      const x = numVal(a), y = numVal(b);
      const wrap = (r) => (fl ? new Float(r) : r);
      if (op === "+") return wrap(x + y);
      if (op === "-") return wrap(x - y);
      if (op === "*") return wrap(x * y);
      if ((op === "/" || op === "%") && y === 0) throw new EmberError("DivisionByZero", `cannot divide ${toText(a)} by zero`, line);
      if (op === "/") return (!fl && cfg.intDivision) ? Math.trunc(x / y) : new Float(x / y);
      if (op === "%") return wrap(x % y);
      throw new EmberError("InternalError", `unknown operator ${op}`, line);
    }

    function checkIndex(t, i, line) {
      if (!Array.isArray(t) && typeof t !== "string") throw new EmberError("TypeError", `cannot index a ${typeName(t)}`, line);
      if (typeof i !== "number") throw new EmberError("TypeError", "index must be an integer", line);
      if (i < 0 || i >= t.length) throw new EmberError("IndexError", `index ${i} is out of range (length ${t.length})`, line);
      return i;
    }

    function call(f, args, line) {
      if (!f || !f.isFunction) throw new EmberError("TypeError", `a ${typeName(f)} is not callable`, line);
      if (f.builtin) {
        const [lo, hi] = f.arity;
        if (args.length < lo || args.length > hi) {
          throw new EmberError("TypeError", `${f.name}() expects ${lo === hi ? lo : `${lo}-${hi}`} argument(s), got ${args.length}`, line);
        }
        try { return f.fn(...args); }
        catch (e) { if (e instanceof EmberError && !e.line) e.line = line; throw e; }
      }
      if (args.length !== f.params.length) throw new EmberError("TypeError", `${f.name}() expects ${f.params.length} argument(s), got ${args.length}`, line);
      if (depth >= MAX_CALL_DEPTH) throw new EmberError("StackOverflow", `more than ${MAX_CALL_DEPTH} nested calls`, line);
      const env = new Env(f.closure);
      f.params.forEach((p, i) => env.declare(p, args[i], line));
      depth++;
      try { execBlock(f.body, env); return null; }
      catch (e) { if (e && e[RETURN]) return e.value; throw e; }
      finally { depth--; }
    }

    try { execBlock(program.body, globals); }
    catch (e) {
      if (e && e[RETURN]) throw new EmberError("SyntaxError", "'return' outside a function", null);
      if (e === BREAK) throw new EmberError("SyntaxError", "'break' outside a loop", null);
      throw e;
    }
  }

  function astToText(node, indent) {
    indent = indent || 0;
    const pad = "  ".repeat(indent);
    if (Array.isArray(node)) return node.map((x) => astToText(x, indent)).join("");
    if (node && typeof node === "object" && node.kind) {
      let s = `${pad}${node.kind} (line ${node.line})\n`;
      for (const [k, v] of Object.entries(node)) {
        if (k === "kind" || k === "line") continue;
        if (v && typeof v === "object" && !(v instanceof Float)) s += `${pad}  ${k}:\n` + astToText(v, indent + 2);
        else s += `${pad}  ${k}: ${v instanceof Float ? floatText(v.v) : JSON.stringify(v)}\n`;
      }
      return s;
    }
    return `${pad}${node instanceof Float ? floatText(node.v) : JSON.stringify(node)}\n`;
  }

  function tokensToText(tokens) {
    return tokens.map((t) => {
      const v = t.value instanceof Float ? floatText(t.value.v) : JSON.stringify(t.value);
      const typed = t.type === "KEYWORD" && t.text !== t.value ? `   (typed as "${t.text}")` : "";
      return `${String(t.line).padStart(3)}  ${t.type.padEnd(8)} ${v}${typed}`;
    }).join("\n");
  }

  global.Ember = {
    DEFAULT_CONFIG, FIXED_KEYWORDS, EmberError, run,
    tokenize: (src, cfg) => tokenize(src, Object.assign({}, DEFAULT_CONFIG, cfg || {})),
    parse: (src, cfg) => { const c = Object.assign({}, DEFAULT_CONFIG, cfg || {}); return parse(tokenize(src, c), c); },
    astToText, tokensToText,
    BUILTIN_NAMES: ["len", "str", "int", "float", "type", "abs", "max", "min", "pow", "round", "sqrt", "push", "pop", "upper", "lower", "ask"],
  };
})(typeof window !== "undefined" ? window : globalThis);
