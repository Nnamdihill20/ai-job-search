/*
 * stages.js - content for the 11 language-design stages.
 * Each stage has: an explanation, decisions (each with >= 2 suggestions),
 * questions that guide the designer, an example generated from the current
 * configuration, and the implementation status in the prototype.
 *
 * Option fields:
 *   config      - changes the generated interpreter (keyword, comment, ...)
 *   implemented - true if the prototype interpreter supports this option
 *   design      - sentence used in the generated language specification
 */
(function (global) {
  "use strict";

  const STAGES = [
    {
      id: "lexical",
      title: "Lexical Structure",
      icon: "Aa",
      summary: "The words and symbols of the language: keywords, identifiers, literals and tokens.",
      explanation:
        "The lexer (scanner) is the first phase of an interpreter. It reads raw characters and groups them into tokens: keywords " +
        "(reserved words such as <code>if</code>), identifiers (names the programmer invents), literals (numbers and strings written " +
        "directly in code), operators and punctuation. Comments and whitespace are discarded here.",
      decisions: [
        {
          key: "comment",
          label: "Comment style",
          custom: "comment",
          options: [
            { value: "#", title: "Hash comments  #", desc: "Familiar from Python, Ruby and shell scripts. One character, easy to type.", config: { comment: "#" }, implemented: true, design: "Line comments start with <code>#</code> and run to the end of the line." },
            { value: "//", title: "Slash comments  //", desc: "C, Java and JavaScript style. Recognisable to most programmers.", config: { comment: "//" }, implemented: true, design: "Line comments start with <code>//</code> and run to the end of the line." },
            { value: ";;", title: "Lisp comments  ;;", desc: "Racket/Scheme heritage. Nice if you implement in DrRacket.", config: { comment: ";;" }, implemented: true, design: "Line comments start with <code>;;</code> and run to the end of the line." },
          ],
        },
        {
          key: "identifiers",
          label: "Identifier rules",
          options: [
            { value: "snake", title: "Letters, digits, underscore", desc: "Must start with a letter or _ (e.g. number1, total_sum). Case-sensitive.", implemented: true, design: "Identifiers start with a letter or underscore, may contain digits, and are case-sensitive." },
            { value: "kebab", title: "Allow dashes (kebab-case)", desc: "Lisp style names such as total-sum. Requires spaces around minus.", implemented: false, design: "Identifiers may contain dashes (kebab-case); the minus operator must be surrounded by spaces." },
          ],
        },
      ],
      questions: [
        "Which words will be reserved keywords, and can a programmer use them as variable names?",
        "What characters may an identifier contain? Is the language case-sensitive?",
        "How are string literals written and how are special characters (newline, quote) escaped?",
      ],
      example: (c) =>
        `${c.comment} tokens: KEYWORD IDENT OP NUMBER\n${c.keywords.let} number1 = 20\n${c.keywords.show} "Hello\\tworld"   ${c.comment} a STRING literal with an escape`,
      status: "Implemented",
      statusNote: "The Lexer class turns source text into NUMBER, STRING, IDENT, KEYWORD and OP tokens with line numbers. Try the Tokens view in the Playground.",
      tips: [
        "Keep keywords short and pronounceable - students read code aloud.",
        "Reserve every keyword you might need later; adding one breaks programs that used it as a name.",
      ],
    },
    {
      id: "syntax",
      title: "Syntax",
      icon: "{ }",
      summary: "The grammar: which arrangements of tokens form valid expressions and statements.",
      explanation:
        "Syntax is the set of rules that decides whether a program is well-formed. It is usually written as a grammar (BNF/EBNF). " +
        "The parser checks the token sequence against the grammar and builds an <em>abstract syntax tree</em> (AST). Syntax covers " +
        "statement separators, how blocks begin and end, and operator precedence.",
      decisions: [
        {
          key: "show",
          label: "Output statement keyword",
          custom: "show",
          options: [
            { value: "show", title: "show", desc: "Friendly and short:  show \"Total:\", x", config: { show: "show" }, implemented: true, design: "Output uses the <code>show</code> statement followed by comma-separated expressions." },
            { value: "print", title: "print", desc: "The conventional choice in most languages.", config: { show: "print" }, implemented: true, design: "Output uses the <code>print</code> statement followed by comma-separated expressions." },
            { value: "display", title: "display", desc: "Reads like English; long but very clear for beginners.", config: { show: "display" }, implemented: true, design: "Output uses the <code>display</code> statement followed by comma-separated expressions." },
            { value: "say", title: "say", desc: "Playful and the shortest option (used by Raku).", config: { show: "say" }, implemented: true, design: "Output uses the <code>say</code> statement followed by comma-separated expressions." },
          ],
        },
        {
          key: "end",
          label: "Block style",
          custom: "end",
          options: [
            { value: "end", title: "Keyword blocks ending in  end", desc: "Like Ruby and Lua. No braces, no significant indentation.", config: { end: "end" }, implemented: true, design: "Blocks are closed with the keyword <code>end</code>; one statement per line (or separated by <code>;</code>)." },
            { value: "done", title: "Keyword blocks ending in  done", desc: "Shell-script flavour; reads naturally after loops.", config: { end: "done" }, implemented: true, design: "Blocks are closed with the keyword <code>done</code>; one statement per line (or separated by <code>;</code>)." },
            { value: "braces", title: "Curly braces  { }", desc: "C-family style. Familiar, but easy to mismatch.", implemented: false, design: "Blocks are delimited with curly braces (design only - the prototype uses keyword blocks)." },
          ],
        },
      ],
      questions: [
        "How does a statement end - newline, semicolon, or both?",
        "How does a block of code begin and end?",
        "Which operators bind tighter? Should 2 + 3 * 4 equal 14 or 20?",
      ],
      example: (c) =>
        `if number1 > number2 then\n    ${c.keywords.show} "first is bigger"\n${c.keywords.end}\n${c.keywords.show} 2 + 3 * 4      ${c.comment} 14: * binds tighter than +`,
      status: "Implemented",
      statusNote: "A recursive-descent Parser builds the AST following the grammar in the Technical Manual. Syntax errors report the line number.",
      tips: [
        "Write the grammar in EBNF before coding the parser - each rule becomes one parser function.",
        "Precedence is encoded by the order in which parser functions call each other.",
      ],
    },
    {
      id: "semantics",
      title: "Semantics",
      icon: "≡",
      summary: "The meaning of each construct: what actually happens when a statement runs.",
      explanation:
        "Semantics defines behaviour. Two languages can share syntax yet differ in meaning (does <code>7 / 2</code> give 3 or 3.5?). " +
        "Our interpreter uses <em>operational semantics</em>: a tree-walking evaluator visits each AST node and performs its action, " +
        "in a defined order (left to right, operands before operators).",
      decisions: [
        {
          key: "division",
          label: "Meaning of integer / integer",
          options: [
            { value: "int", title: "Integer division", desc: "20 / 5 = 4 and 7 / 2 = 3 (truncates toward zero). Matches the required output exactly.", config: { intDivision: true }, implemented: true, design: "Dividing two integers produces an integer, truncated toward zero (20 / 5 = 4, 7 / 2 = 3); if either operand is a float the result is a float." },
            { value: "float", title: "Always real division", desc: "7 / 2 = 3.5, but 20 / 5 shows 4.0 instead of 4.", config: { intDivision: false }, implemented: true, design: "Division always produces a float (7 / 2 = 3.5, 20 / 5 = 4.0)." },
          ],
        },
        {
          key: "evaluation",
          label: "Evaluation strategy",
          options: [
            { value: "eager", title: "Eager, left-to-right", desc: "Arguments are evaluated before a call; and/or short-circuit.", implemented: true, design: "Evaluation is eager and left-to-right; <code>and</code>/<code>or</code> short-circuit." },
            { value: "lazy", title: "Lazy evaluation", desc: "Values are computed only when needed (Haskell). Powerful but harder to reason about.", implemented: false, design: "Expressions are evaluated lazily, only when their value is needed (design only)." },
          ],
        },
      ],
      questions: [
        "What does division of two integers produce?",
        "In what order are operands and function arguments evaluated?",
        "Which values count as true and false in a condition?",
      ],
      example: (c) =>
        `${c.keywords.show} 7 / 2       ${c.comment} ${c.intDivision ? "3   (integer division)" : "3.5 (real division)"}\n${c.keywords.show} 7.0 / 2     ${c.comment} 3.5\n${c.keywords.show} false and 1 / 0   ${c.comment} false - right side never runs`,
      status: "Implemented",
      statusNote: "The Interpreter class evaluates each AST node. Only false and nil are falsy.",
      tips: [
        "Write down the result of tricky cases (7 / 2, -7 / 2, 1 / 0) before implementing them.",
        "Short-circuit evaluation lets programmers write safe guards like  b != 0 and a / b > 1.",
      ],
    },
    {
      id: "types",
      title: "Data Types",
      icon: "T",
      summary: "The kinds of values a program can work with: integers, strings, booleans and more.",
      explanation:
        "A type is a set of values plus the operations allowed on them. Languages differ in <em>which</em> types are built in and " +
        "<em>when</em> types are checked: statically (before running, like Java) or dynamically (while running, like Python).",
      decisions: [
        {
          key: "typing",
          label: "Type checking",
          options: [
            { value: "dynamic", title: "Dynamic, strong typing", desc: "Variables hold any type; mixing incompatible types raises a TypeError at run time.", implemented: true, design: "Typing is dynamic and strong: values carry their type and invalid operations (e.g. \"a\" * 3) raise a TypeError." },
            { value: "static", title: "Static typing with annotations", desc: "let x: int = 5 - errors found before the program runs.", implemented: false, design: "Variables are declared with type annotations and checked before execution (design only)." },
          ],
        },
        {
          key: "typeset",
          label: "Built-in types",
          options: [
            { value: "core", title: "int, float, string, bool, nil, list", desc: "A practical set for real programs.", implemented: true, design: "Built-in types: int, float, string, bool, nil and list (functions are also values)." },
            { value: "minimal", title: "int, string, bool only", desc: "Simplest possible language - easy to implement and teach.", implemented: true, design: "Programs use int, string and bool values (the prototype additionally supports float, nil and list)." },
          ],
        },
      ],
      questions: [
        "Which types are built in? Is there a value meaning 'nothing'?",
        "Are types checked before the program runs or while it runs?",
        "What happens when you combine different types, e.g. \"Age: \" + 21?",
      ],
      example: (c) =>
        `${c.keywords.let} age = 21          ${c.comment} int\n${c.keywords.let} gpa = 3.75        ${c.comment} float\n${c.keywords.let} name = "Ada"      ${c.comment} string\n${c.keywords.let} ok = true         ${c.comment} bool\n${c.keywords.show} type(gpa), "Age: " + age`,
      status: "Implemented",
      statusNote: "int, float, string, bool, nil and list are implemented; type() reports a value's type. Static typing is design-only.",
      tips: [
        "Allowing string + number to concatenate is convenient for output but decide it deliberately.",
        "A nil/none value is useful for 'no result yet' but is a classic source of bugs.",
      ],
    },
    {
      id: "variables",
      title: "Variables and Scope",
      icon: "x=",
      summary: "How variables are declared, assigned, and where in the program they can be seen.",
      explanation:
        "A variable binds a name to a value. <em>Scope</em> decides where that name is visible. With lexical (static) scope, " +
        "visibility follows the program text: a variable declared inside a block or function is only visible there, and inner " +
        "blocks can see outer names.",
      decisions: [
        {
          key: "let",
          label: "Declaration keyword",
          custom: "let",
          options: [
            { value: "let", title: "let", desc: "Modern and short (JavaScript, Swift, Rust).", config: { let: "let" }, implemented: true, design: "Variables are declared with <code>let name = value</code> and reassigned with <code>name = value</code>." },
            { value: "var", title: "var", desc: "Classic and widely recognised.", config: { let: "var" }, implemented: true, design: "Variables are declared with <code>var name = value</code> and reassigned with <code>name = value</code>." },
            { value: "create", title: "create", desc: "Very explicit for beginners: create number1 = 20.", config: { let: "create" }, implemented: true, design: "Variables are declared with <code>create name = value</code> and reassigned with <code>name = value</code>." },
            { value: "make", title: "make", desc: "Short, plain-English alternative.", config: { let: "make" }, implemented: true, design: "Variables are declared with <code>make name = value</code> and reassigned with <code>name = value</code>." },
          ],
        },
        {
          key: "scope",
          label: "Scope rule",
          options: [
            { value: "block", title: "Block (lexical) scope", desc: "Every if/while/function body gets its own scope; inner code sees outer names.", implemented: true, design: "Scope is lexical and block-based: each block creates a new scope, and inner declarations shadow outer ones." },
            { value: "function", title: "Function scope", desc: "Like Python: only functions create new scopes.", implemented: false, design: "Only function bodies create a new scope (design only - the prototype uses block scope)." },
          ],
        },
      ],
      questions: [
        "Must a variable be declared before use? What happens if it is declared twice?",
        "Where is a variable declared inside a loop or function visible?",
        "Can an inner block reuse (shadow) a name from an outer block?",
      ],
      example: (c) =>
        `${c.keywords.let} x = "global"\nif true then\n    ${c.keywords.let} x = "inner"    ${c.comment} shadows the outer x\n    ${c.keywords.show} x             ${c.comment} inner\n${c.keywords.end}\n${c.keywords.show} x                 ${c.comment} global`,
      status: "Implemented",
      statusNote: "Environments form a chain (one per block). Using an undeclared variable or declaring one twice in the same scope is a NameError.",
      tips: [
        "Requiring a declaration keyword catches typos: 'totl = 5' becomes an error instead of a new variable.",
        "Block scope prevents loop variables from leaking out of the loop.",
      ],
    },
    {
      id: "operators",
      title: "Operators",
      icon: "+−",
      summary: "Arithmetic, comparison and logical operators, with their precedence.",
      explanation:
        "Operators combine values. Each has a <em>precedence</em> (which binds tighter) and an <em>associativity</em> " +
        "(how a chain like 10 - 4 - 3 groups). Our precedence, low to high: <code>or</code>, <code>and</code>, <code>not</code>, " +
        "comparisons, <code>+ -</code>, <code>* / %</code>, unary minus.",
      decisions: [
        {
          key: "logical",
          label: "Logical operator spelling",
          options: [
            { value: "words", title: "Words: and, or, not", desc: "Readable: if age > 18 and member then ...", implemented: true, design: "Logical operators are written <code>and</code>, <code>or</code>, <code>not</code> (symbols <code>&amp;&amp; || !</code> are accepted too)." },
            { value: "symbols", title: "Symbols: &&, ||, !", desc: "Compact C-style operators.", implemented: true, design: "Logical operators are written <code>&amp;&amp;</code>, <code>||</code>, <code>!</code> (the words and/or/not are accepted too)." },
          ],
        },
        {
          key: "concat",
          label: "String concatenation",
          options: [
            { value: "plus", title: "Overload +", desc: "\"Total: \" + 25 joins text; numbers are converted automatically.", implemented: true, design: "<code>+</code> concatenates when either operand is a string." },
            { value: "dots", title: "Separate .. operator", desc: "Like Lua: avoids confusing addition with joining text.", implemented: false, design: "Strings are joined with a dedicated <code>..</code> operator (design only)." },
          ],
        },
      ],
      questions: [
        "Which arithmetic operators exist? Is there a modulo or power operator?",
        "What is the precedence and associativity of each operator?",
        "Are logical operators written as words or symbols?",
      ],
      example: (c) =>
        `${c.keywords.show} 7 + 3, 7 - 3, 7 * 3, 7 / 2, 7 % 3\n${c.keywords.show} 7 > 3, 7 == 7, 3 != 3\n${c.keywords.show} true and not false\n${c.keywords.show} "Total: " + (20 + 5)`,
      status: "Implemented",
      statusNote: "Arithmetic (+ - * / %), comparison (== != < <= > >=) and logical (and or not, && || !) operators are implemented with standard precedence.",
      tips: [
        "Use the familiar mathematical precedence - surprising precedence causes bugs.",
        "Decide whether 1 == 1.0 is true (Ember says yes: numbers compare by value).",
      ],
    },
    {
      id: "control",
      title: "Control Flow",
      icon: "⤷",
      summary: "Conditions, loops and the order in which statements execute.",
      explanation:
        "By default statements run top to bottom. Control-flow constructs change that order: <em>selection</em> " +
        "(if / elif / else) chooses a path, <em>iteration</em> (while, for) repeats, and <em>jumps</em> (break, return) leave a " +
        "construct early.",
      decisions: [
        {
          key: "loops",
          label: "Loop constructs",
          options: [
            { value: "both", title: "while + counted for", desc: "while cond do ... and  for i in 1 to 10 do ...", implemented: true, design: "Loops: <code>while condition do ... end</code> and the counted loop <code>for i in a to b do ... end</code> (inclusive); <code>break</code> exits a loop." },
            { value: "while", title: "while only", desc: "One loop keeps the language tiny; counting is done by hand.", implemented: true, design: "The only loop is <code>while condition do ... end</code>; <code>break</code> exits a loop." },
          ],
        },
        {
          key: "selection",
          label: "Selection",
          options: [
            { value: "ifelif", title: "if / elif / else", desc: "Any number of elif branches, one optional else.", implemented: true, design: "Selection uses <code>if cond then ... elif cond then ... else ... end</code>." },
            { value: "match", title: "if/else plus match", desc: "Add a match/case statement for many alternatives.", implemented: false, design: "A <code>match</code> statement selects among many constant cases (design only)." },
          ],
        },
      ],
      questions: [
        "How are conditions written, and how are multiple alternatives expressed?",
        "Which loops are available? Can a loop be exited early?",
        "Does a for-loop include its upper bound?",
      ],
      example: (c) =>
        `${c.keywords.let} total = 0\nfor i in 1 to 5 do\n    total = total + i\n${c.keywords.end}\nif total > 10 then\n    ${c.keywords.show} "big", total\nelse\n    ${c.keywords.show} "small"\n${c.keywords.end}`,
      status: "Implemented",
      statusNote: "if/elif/else, while, for-in-to and break are implemented (DrRacket version: if/elif/else and while).",
      tips: [
        "Inclusive ranges (1 to 5) read naturally for beginners.",
        "Make sure every loop construct has a clear way to terminate.",
      ],
    },
    {
      id: "functions",
      title: "Functions",
      icon: "ƒ",
      summary: "Reusable named code with parameters and return values.",
      explanation:
        "Functions package code for reuse. Design questions include how parameters are passed, how values are returned, whether " +
        "functions can be recursive, and whether they are <em>first-class</em> values that can be stored and returned (closures).",
      decisions: [
        {
          key: "func",
          label: "Function keyword",
          custom: "func",
          options: [
            { value: "func", title: "func", desc: "Short and clear (Go, Swift).", config: { func: "func" }, implemented: true, design: "Functions are declared with <code>func name(params) ... end</code> and return values with <code>return</code>." },
            { value: "def", title: "def", desc: "Python and Ruby programmers feel at home.", config: { func: "def" }, implemented: true, design: "Functions are declared with <code>def name(params) ... end</code> and return values with <code>return</code>." },
            { value: "fn", title: "fn", desc: "Minimal, as in Rust.", config: { func: "fn" }, implemented: true, design: "Functions are declared with <code>fn name(params) ... end</code> and return values with <code>return</code>." },
            { value: "function", title: "function", desc: "Most explicit (JavaScript, Lua).", config: { func: "function" }, implemented: true, design: "Functions are declared with <code>function name(params) ... end</code> and return values with <code>return</code>." },
          ],
        },
        {
          key: "passing",
          label: "Parameter passing",
          options: [
            { value: "value", title: "Pass by value (sharing)", desc: "Numbers/strings are copied; lists are shared references, like Python.", implemented: true, design: "Arguments are passed by value; lists are passed as shared references. Functions are first-class closures and may be recursive." },
            { value: "reference", title: "Pass by reference", desc: "The function can reassign the caller's variables.", implemented: false, design: "Parameters are passed by reference (design only)." },
          ],
        },
      ],
      questions: [
        "How is a function declared and called? Must the argument count match?",
        "How are values returned? What does a function return if it has no return?",
        "Can functions be recursive, nested, or stored in variables?",
      ],
      example: (c) =>
        `${c.keywords.func} add(a, b)\n    return a + b\n${c.keywords.end}\n\n${c.keywords.func} factorial(n)\n    if n <= 1 then\n        return 1\n    ${c.keywords.end}\n    return n * factorial(n - 1)\n${c.keywords.end}\n${c.keywords.show} add(20, 5), factorial(5)`,
      status: "Implemented",
      statusNote: "User functions with parameters, return, recursion and closures are implemented. Calling with the wrong number of arguments is a TypeError.",
      tips: [
        "Checking argument counts at call time catches many beginner mistakes.",
        "Returning nil when there is no return statement keeps behaviour predictable.",
      ],
    },
    {
      id: "memory",
      title: "Memory Management",
      icon: "▦",
      summary: "How memory for values, variables and calls is allocated and reclaimed.",
      explanation:
        "Every value and every scope needs memory. Languages either make the programmer free memory manually (C), count " +
        "references (Swift), or use a <em>garbage collector</em> that reclaims unreachable objects automatically (Java, Python, " +
        "Racket). Function calls also use a call stack, which needs a limit to stop runaway recursion.",
      decisions: [
        {
          key: "strategy",
          label: "Reclaiming memory",
          options: [
            { value: "gc", title: "Automatic garbage collection", desc: "Values and scopes are freed when unreachable. Safe and simple for users.", implemented: true, design: "Memory is managed automatically: values and environments live on the heap and are reclaimed by the host garbage collector (Python / Racket) when unreachable." },
            { value: "manual", title: "Manual alloc / free", desc: "Maximum control, but risks leaks and dangling references.", implemented: false, design: "Programmers allocate and release memory explicitly with alloc/free (design only)." },
            { value: "refcount", title: "Reference counting", desc: "Freed as soon as the last reference disappears; cycles need care.", implemented: false, design: "Each value counts its references and is freed when the count reaches zero (design only)." },
          ],
        },
        {
          key: "stack",
          label: "Call-stack protection",
          options: [
            { value: "limit", title: "Depth limit (200 calls)", desc: "Infinite recursion stops with a clear StackOverflow error.", implemented: true, design: "The call stack is limited to 200 nested calls; deeper recursion raises StackOverflow." },
            { value: "none", title: "No limit", desc: "Relies on the host; runaway recursion crashes the interpreter.", implemented: false, design: "There is no recursion limit (design only)." },
          ],
        },
      ],
      questions: [
        "Who frees memory - the programmer or the runtime?",
        "When is the memory for a local variable released?",
        "What should happen when recursion goes too deep?",
      ],
      example: (c) =>
        `${c.keywords.func} forever(n)\n    return forever(n + 1)\n${c.keywords.end}\n${c.keywords.try}\n    forever(0)\n${c.keywords.catch} e\n    ${c.keywords.show} e      ${c.comment} StackOverflow: more than 200 nested calls\n${c.keywords.end}`,
      status: "Implemented (via host GC)",
      statusNote: "Each scope is an Environment object; when no closure refers to it, Python's (or Racket's) garbage collector frees it. The call-depth limit is implemented. Manual memory control is design-only.",
      tips: [
        "A tree-walking interpreter can reuse its host language's garbage collector - explain that clearly.",
        "Closures keep their defining scope alive - a good example of why GC is needed.",
      ],
    },
    {
      id: "libraries",
      title: "Libraries",
      icon: "▤",
      summary: "Built-in functions and reusable code that ship with the language.",
      explanation:
        "A standard library gives programmers ready-made tools: input/output, math, string and list helpers. Larger languages also " +
        "provide a module system so programmers can split code into files and reuse other people's libraries.",
      decisions: [
        {
          key: "stdlib",
          label: "Standard library",
          options: [
            { value: "core", title: "Core built-ins", desc: "len, str, int, float, type, abs, max, min, pow, round, sqrt, push, pop, upper, lower, ask.", implemented: true, design: "A core library of built-in functions: len, str, int, float, type, abs, max, min, pow, round, sqrt, push, pop, upper, lower and ask (input)." },
            { value: "modules", title: "Core + modules (use math)", desc: "Group functions into modules imported with a use statement.", implemented: false, design: "Libraries are organised into modules loaded with <code>use name</code> (design only - the prototype exposes core built-ins globally)." },
          ],
        },
        {
          key: "calc",
          label: "Arithmetic helpers",
          options: [
            { value: "operators", title: "Use operators (+ - * /)", desc: "Arithmetic is built into the syntax: number1 + number2.", implemented: true, design: "Arithmetic is performed with operators rather than library calls." },
            { value: "functions", title: "Library functions ADD(), SUBTRACT() ...", desc: "Calculator-style named functions, easy to read for non-programmers.", implemented: false, design: "Arithmetic library functions ADD, SUBTRACT, MULTIPLY and DIVIDE are provided (design only; they can be written as user functions)." },
          ],
        },
      ],
      questions: [
        "Which built-in functions does every program need?",
        "How will programmers reuse code across files?",
        "Should library functions validate their arguments?",
      ],
      example: (c) =>
        `${c.keywords.let} scores = [90, 85, 77]\npush(scores, 100)\n${c.keywords.show} len(scores), max(90, 100), sqrt(144)\n${c.keywords.show} upper("ember"), int("42") + 1`,
      status: "Implemented",
      statusNote: "16 built-in functions are implemented in Python (7 in the DrRacket subset). Modules are design-only.",
      tips: [
        "Start small - a library is easier to grow than to shrink.",
        "Built-ins should raise the same error kinds as the language (TypeError, ValueError).",
      ],
    },
    {
      id: "errors",
      title: "Error Handling",
      icon: "!",
      summary: "Detecting programming errors and recovering from them.",
      explanation:
        "Errors are detected at different phases: <em>lexical</em> (bad character), <em>syntax</em> (missing end), and " +
        "<em>run time</em> (division by zero, undefined variable). Good languages report the kind of error and the line, and let " +
        "programs recover with an exception-handling construct.",
      decisions: [
        {
          key: "handlers",
          label: "Exception-handling keywords",
          custom: "trycatch",
          options: [
            { value: "trycatch", title: "try / catch", desc: "Standard in Java, JavaScript and C#.", config: { try: "try", catch: "catch" }, implemented: true, design: "Errors are handled with <code>try ... catch err ... end</code>; programs raise their own errors with <code>throw</code>." },
            { value: "attempt", title: "attempt / rescue", desc: "Ruby-inspired and descriptive.", config: { try: "attempt", catch: "rescue" }, implemented: true, design: "Errors are handled with <code>attempt ... rescue err ... end</code>; programs raise their own errors with <code>throw</code>." },
            { value: "guard", title: "guard / handle", desc: "Emphasises protecting a block of code.", config: { try: "guard", catch: "handle" }, implemented: true, design: "Errors are handled with <code>guard ... handle err ... end</code>; programs raise their own errors with <code>throw</code>." },
          ],
        },
        {
          key: "reporting",
          label: "Error reports",
          options: [
            { value: "kindline", title: "Kind + message + line", desc: "Error [line 9] DivisionByZero: cannot divide 20 by zero", implemented: true, design: "Uncaught errors stop the program with the error kind, a message and the line number." },
            { value: "hint", title: "Add a 'did you mean' hint", desc: "Suggest the closest variable name for typos.", implemented: false, design: "Error reports include a suggested fix (design only)." },
          ],
        },
      ],
      questions: [
        "Which errors are detected before running and which while running?",
        "What information should an error message contain?",
        "How can a program recover from an error or signal its own?",
      ],
      example: (c) =>
        `${c.keywords.let} number2 = 0\n${c.keywords.try}\n    ${c.keywords.show} 20 / number2\n${c.keywords.catch} err\n    ${c.keywords.show} "Caught:", err\n${c.keywords.end}\n${c.comment} Caught: DivisionByZero: cannot divide 20 by zero`,
      status: "Implemented",
      statusNote: "LexError, SyntaxError, NameError, TypeError, ValueError, IndexError, DivisionByZero, StackOverflow and UserError (throw) are implemented, with try/catch recovery.",
      tips: [
        "Always include the line number - it is the single most useful piece of information.",
        "Name error kinds after the cause (DivisionByZero) rather than the symptom.",
      ],
    },
  ];

  global.STAGES = STAGES;
})(typeof window !== "undefined" ? window : globalThis);
