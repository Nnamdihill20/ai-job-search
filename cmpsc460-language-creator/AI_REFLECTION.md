# Part V – AI Assistance and Reflection

**Student:** Nnamdi Hill · **Course:** CMPSC 460 – Principles of Programming Languages

> **Draft note (delete before submitting):** This reflection was drafted from what actually happened while the project was being built. The facts are accurate: the tool used, the first prompt, and the bugs found and fixed. Rewrite it in your own voice, add any other tools or prompts you used, and fill in the bracketed parts. The assignment says you must understand and be able to explain everything you submit.

## 1. AI tools used

- **Claude Code** (Anthropic's agentic coding assistant). It generated the interpreter, the website, the unit tests, the screenshots and the PowerPoint, and it ran the programs to check them.
- [Add any other tool you used, such as ChatGPT or Microsoft Copilot, or delete this line.]

## 2. How AI helped

- **Design:** it proposed a language (Ember) with readable keywords and explained the trade-off behind each design option. Examples: integer vs. real division, block vs. function scope, garbage collection vs. manual memory management.
- **Implementation:** it wrote a classic three-stage interpreter (lexer → recursive-descent parser → tree-walking evaluator) in Python, ported it to Racket for DrRacket, and ported it to JavaScript for the website's Playground.
- **Testing:** it wrote 24 unit tests, one or more per language component, and ran the same programs through all three interpreters to confirm identical output.
- **Documentation:** it drafted the User Manual, the Technical Manual (with an EBNF grammar), the README and the slides.
- **Learning:** I asked it to explain parts of the code, such as how precedence falls out of the order of parser functions and how an `Environment` chain implements lexical scope.

## 3. Prompts

**Prompt 1 (actual first prompt):** I pasted the full assignment text and asked for the complete project:

> "CMPSC 460 – Principles of Programming Languages. Assignment: Design and Build Your Own Programming Language Using AI … [full assignment text: website requirements, the 11 components, the arithmetic calculator with number1 = 20 and number2 = 5, the 15-slide PowerPoint structure, the AI reflection and the deliverables list]."

**Prompt 2:** [Replace with a follow-up prompt you actually used. Example:]

> "Explain how your parser handles operator precedence, and walk me through what happens, token by token, when Ember runs `show number1 / number2`."

**Prompt 3 (optional):** [Example:]

> "Add a test that proves division by zero is reported with the correct line number, and show me the output."

## 4. AI limitations and incorrect suggestions (and how they were fixed)

None of these problems was visible from the code alone. Each one appeared only when the output was run or looked at, which is the main lesson of this project.

| Problem in the AI-generated code | How it was found | Fix |
|---|---|---|
| The Racket interpreter printed a stray `#t` (or `#f`) after every program, because the `main` submodule printed the return value of `run-file`. | Running `racket ember.rkt examples/calculator.emb` and comparing with the expected output. | Wrapped the call in `(void ...)`. |
| The `--tokens` listing showed newline tokens as `'\\n'` instead of `'\n'` (double-escaped). | Reading the token output during testing. | Stored a real newline character in the token value. |
| A first JavaScript port would have used JavaScript's single number type, so `7 / 2` would give `3.5` and `20 / 5` would print differently from Python. | Thinking through the Semantics component (integer vs. real division). | Floats are boxed in a `Float` class so ints and floats stay distinct. All example programs are run through Python, Racket and JavaScript and their outputs compared. |
| The website's mobile layout overflowed sideways, and a "Continue your design" panel appeared on first visit even though it was marked `hidden`. | Looking at screenshots of the site on desktop and phone sizes. | Grid columns use `minmax(0, 1fr)`, and a global `[hidden] { display: none !important; }` rule stops `display: flex` from overriding `hidden`. |
| The website's "Design Assistant" is rule-based, not a live AI model. An AI chatbot would need an API key and an internet connection. | Design decision. | Labelled honestly in the interface as a built-in, rule-based helper that works offline. |

[Add a limitation you noticed yourself, for example an explanation you had to ask for twice or a suggestion you rejected.]

## 5. What I learned

- **Syntax and semantics really are separate.** The parser only knows grammar. Changing what `/` means (integer vs. real division) touched only one function in the evaluator.
- **Keywords are just data.** Because the lexer maps the programmer's spelling to a canonical keyword, the website can rename `let` to `create` without touching the parser. The generated "Nova" language proved this.
- **Scope is a linked list of dictionaries.** Each block creates an `Environment` whose parent is the enclosing one. Closures work because a function keeps a pointer to the environment where it was defined.
- **Memory management can be inherited.** A tree-walking interpreter can rely on its host language's garbage collector, but it still needs its own protection against runaway recursion (the 200-call limit).
- **AI speeds up the work, but testing is mine.** The AI produced a lot of correct code quickly. Every bug above was caught only by running the code and checking the result against what I expected.
- [Add your own takeaway.]
