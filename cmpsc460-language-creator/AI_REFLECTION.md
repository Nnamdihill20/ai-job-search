# Part V – AI Assistance and Reflection

**Student:** Nnamdi Hill · **Course:** CMPSC 460 – Principles of Programming Languages

## 1. AI tools used

- **Claude Code** (Anthropic's agentic coding assistant) was the only AI tool used. It generated the website, the Ember interpreters (Python, Racket and JavaScript), the unit tests, the example programs, the screenshots, the PowerPoint and the documentation. It also ran the programs to check the results.

## 2. How AI helped

- **Language design:** it proposed Ember, a small language with readable keywords (`let`, `show`, `func`, `end`, `try`/`catch`). For each of the 11 components it laid out at least two design options and their trade-offs. Examples: integer vs. real division, block vs. function scope, garbage collection vs. manual memory management.
- **Implementation:** it wrote a classic three-stage interpreter in Python: lexer, then recursive-descent parser, then tree-walking evaluator. It then ported it to Racket for DrRacket and to JavaScript for the website's Playground.
- **Website:** it built Language Creator AI, the 11-stage design wizard with a progress bar, a Playground and a Generate page. The Generate page writes a working interpreter that uses the keywords the user chose.
- **Testing:** it wrote 24 unit tests covering every component. It ran the same programs through all three interpreters and confirmed the output was identical. It also drove the website in a headless browser to check that it works.
- **Documentation:** it wrote the User Manual, the Technical Manual (including an EBNF grammar), the README, comments in the code that explain each component, and the presentation slides.

## 3. Prompts

**Prompt 1: the main request.** I pasted the full assignment text and asked for the whole project:

> "CMPSC 460 – Principles of Programming Languages. Assignment: Design and Build Your Own Programming Language Using AI … [full assignment text: website requirements, the 11 components, the arithmetic calculator with number1 = 20 and number2 = 5, the 15-slide PowerPoint structure, the AI reflection and the list of deliverables]."

**Prompt 2: getting the files and adding my name.**

> "just give me all the deliverables in this chat, and my name is nnamdi hill"

The AI put my name on the title slide, the README and this reflection. It rebuilt the PowerPoint and the ZIP files and sent every deliverable as a downloadable file.

**Prompt 3: finishing the reflection.**

> "remove draft note and finish reflection for me"

## 4. AI limitations and incorrect suggestions (and how they were fixed)

Every problem below was invisible in the code itself. Each one appeared only when the program was run or its output was looked at.

| Problem in the AI-generated work | How it was found | Fix |
|---|---|---|
| The Racket interpreter printed a stray `#t` (or `#f`) after every program, because the `main` submodule printed the return value of `run-file`. | Running `racket ember.rkt examples/calculator.emb` and comparing with the expected output. | Wrapped the call in `(void ...)`. |
| The `--tokens` listing showed newline tokens as `'\\n'` instead of `'\n'` (double-escaped). | Reading the token output during testing. | Stored a real newline character in the token value. |
| JavaScript has only one number type, so a direct port of the interpreter would make `7 / 2` give `3.5` and would print `20 / 5` differently from Python. | Checking the Semantics design decision (integer vs. real division) against the JavaScript version. | Floats are wrapped in a `Float` class so ints and floats stay distinct. All example programs are run through Python, Racket and JavaScript and their outputs compared. |
| The website's mobile layout overflowed sideways, and a "Continue your design" panel appeared on first visit even though it was marked `hidden`. | Looking at screenshots of the site at desktop and phone sizes. | Grid columns use `minmax(0, 1fr)`, and a global `[hidden] { display: none !important; }` rule stops `display: flex` from overriding `hidden`. |
| The AI cannot invent facts about me. Its first version of this reflection had placeholders for my name, an example "Prompt 2" I had never actually typed, and blanks for my own observations. | Reading the draft before submitting. | Replaced the placeholders with my real name and the follow-up prompts I actually used (Prompts 2 and 3 above). |
| The website's "Design Assistant" is rule-based, not a live AI model, because a real chatbot would need an API key and an internet connection. | Design limitation. | The interface labels it honestly as a built-in, rule-based helper that works offline. |

## 5. What I learned

- **Syntax and semantics really are separate.** The parser only knows the grammar. Changing what `/` means (integer vs. real division) touches only one function in the evaluator.
- **Keywords are just data.** The lexer maps the programmer's spelling to a canonical keyword, so the website can rename `let` to `create` without changing the parser. The generated test language "Nova" ran correctly in both Python and Racket, which proves it.
- **Scope is a chain of environments.** Each block creates an `Environment` whose parent is the enclosing one. Closures work because a function keeps a reference to the environment where it was defined.
- **Memory management can be borrowed from the host.** A tree-walking interpreter can rely on Python's or Racket's garbage collector, but it still needs its own guard against runaway recursion (Ember's 200-call limit raises `StackOverflow`).
- **AI is fast, but it has to be checked.** The AI produced a large amount of working code quickly. Every bug in the table above was caught only by running the code and comparing the result with what was expected, so testing and review stay my responsibility.
