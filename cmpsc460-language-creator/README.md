# Language Creator AI + Ember

**CMPSC 460 – Principles of Programming Languages**
Project: *Design and Build Your Own Programming Language Using AI*
Student: **[Your Name]**

This project has two parts:

1. **Language Creator AI**: an interactive website that guides you through the 11 components of a programming language and generates a working interpreter (Python or DrRacket) for the language you design.
2. **Ember**: the language I designed with it, plus a full interpreter in Python, a core-subset interpreter in Racket (DrRacket), and a JavaScript port that runs in the browser.

## Deliverables checklist

| Requirement | Where |
|---|---|
| Website source (HTML, CSS, JS) | `website/` (also zipped in `deliverables/website.zip`) |
| Interpreter source | `interpreter/ember.py` (Python), `interpreter/ember.rkt` (DrRacket) |
| Arithmetic calculator in the new language | `interpreter/examples/calculator.emb` |
| Division-by-zero test | `interpreter/examples/division_by_zero.emb` |
| PowerPoint (at least 15 slides) | `presentation/Ember_Language_Creator_AI.pptx` (19 slides: the 15 required in order, then 4 appendix slides) |
| Screenshots of successful execution | `screenshots/` |
| AI reflection | `AI_REFLECTION.md` (and slides 15 and 18) |
| Run instructions | this file |

## Requirements

- **Website:** any modern browser. No server, build step or internet connection needed.
- **Python interpreter:** Python 3.8 or newer. Standard library only.
- **DrRacket interpreter:** Racket 8 or newer (DrRacket or the `racket` command).

## Running the website

Open `website/index.html` in a browser by double-clicking it.

1. **Home:** type a language name, pick **Python 3** or **DrRacket**, then click **Start designing**. Or click **Load the sample language (Ember)** to see a finished design.
2. **Designer:** 11 stages. Each stage has an explanation, two or more design suggestions per decision, guiding questions, an example in your syntax and the implementation status. Use **Previous / Next** and watch the progress bar. The **Design Assistant** panel checks your choices and can draft answers.
3. **Playground:** run programs written in your keywords. The **Tokens** and **Syntax tree** tabs show the lexer and parser output.
4. **Generate:** download a ZIP with the interpreter, the calculator program, a division-by-zero demo, the language specification and a README.
5. **User Manual / Technical Manual:** built-in documentation.

Your design is saved in the browser's local storage.

## Running the Python interpreter

```bash
cd interpreter
```

```bash
python ember.py examples/calculator.emb
```

Expected output:

```
Addition: 25
Subtraction: 15
Multiplication: 100
Division: 4
```

Division by zero (handled with `try/catch`, then unhandled):

```bash
python ember.py examples/division_by_zero.emb
```

```
Caught an error -> DivisionByZero: cannot divide 20 by zero
Caught an error -> UserError: safe_divide: the divisor must not be zero
Now dividing without protection...
Error [line 28] DivisionByZero: cannot divide 20 by zero
```

Other modes:

```bash
python ember.py examples/tour.emb
```

```bash
python ember.py --tokens examples/calculator.emb
```

```bash
python ember.py --ast examples/calculator.emb
```

```bash
python ember.py
```

(The last one starts an interactive REPL. Type `exit` to quit.)

Unit tests (24 tests):

```bash
python -m unittest discover tests
```

On some systems the command is `python3` instead of `python`.

## Running the DrRacket interpreter

- **DrRacket:** open `interpreter/ember.rkt` and click **Run**. It runs `examples/calculator.emb`. Change `PROGRAM-FILE` near the top of the file to run another program, or type `(run-file "examples/division_by_zero.emb")` in the interactions window.
- **Terminal:**

```bash
cd interpreter && racket ember.rkt examples/calculator.emb
```

The Racket version covers the core of Ember: `let`, assignment, `show`, `if/elif/else`, `while`, `func/return`, `try/catch/throw`, all operators, int/float/string/bool/nil, block scope and 7 built-ins. Lists, `for` loops and `break` exist only in the Python version.

## Ember at a glance

```
# comment
let x = 20                     # declare
x = x + 1                      # assign
show "x is", x                 # output
if x > 10 then ... elif ... else ... end
while x > 0 do ... end
for i in 1 to 5 do ... end
func add(a, b)
    return a + b
end
try ... catch err ... end      # error handling
throw "something went wrong"
```

Types: `int`, `float`, `string`, `bool`, `nil`, `list`. Built-ins: `len str int float type abs max min pow round sqrt push pop upper lower ask`.

## Project layout

```
cmpsc460-language-creator/
├── README.md                  this file
├── AI_REFLECTION.md           Part V - AI assistance and reflection
├── interpreter/
│   ├── ember.py               Python interpreter (lexer, parser, evaluator, REPL)
│   ├── ember.rkt              DrRacket interpreter (core subset)
│   ├── examples/              calculator, division_by_zero, tour
│   └── tests/test_ember.py    unit tests
├── website/
│   ├── index.html             single-page app (all views + manuals)
│   ├── css/styles.css
│   └── js/                    ember.js (JS interpreter), stages.js, app.js, templates.js
├── presentation/
│   ├── Ember_Language_Creator_AI.pptx
│   └── build_deck.js          script that generated the deck
├── screenshots/               website and terminal screenshots
├── tools/
│   ├── build_templates.py     embeds ember.py / ember.rkt into website/js/templates.js
│   └── package.py             builds the ZIP files in deliverables/
└── deliverables/              website.zip and the full submission ZIP
```

After editing `ember.py` or `ember.rkt`, run `python tools/build_templates.py` so the website downloads the updated interpreter. Run `python tools/package.py` to rebuild the ZIP files.
