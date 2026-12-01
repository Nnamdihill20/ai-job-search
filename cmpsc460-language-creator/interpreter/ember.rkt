#lang racket
;; =============================================================================
;; Ember (core subset) - interpreter written in Racket for DrRacket
;; CMPSC 460 - Principles of Programming Languages
;;
;; Supports: let, assignment, show, if/elif/else, while, func/return,
;;           try/catch/throw, arithmetic, comparison and logical operators,
;;           int/float/string/bool/nil, block scope, a few built-ins.
;; (Lists, for-loops and break are only in the Python implementation.)
;;
;; Run in DrRacket: open this file and press Run. It executes
;;   examples/calculator.emb   (or edit PROGRAM-FILE below)
;; Run from a terminal:  racket ember.rkt examples/calculator.emb
;; In the REPL you can also call: (run-ember "let a = 2\nshow a * 21")
;; =============================================================================

;; --- BEGIN CONFIG ---
(define LANGUAGE-NAME "Ember")
(define KEYWORDS
  (hash "let" "let" "show" "show" "func" "func"
        "end" "end" "try" "try" "catch" "catch"))
(define COMMENT "#")
(define INTEGER-DIVISION #t)
;; --- END CONFIG ---

(define PROGRAM-FILE "examples/calculator.emb")
(define MAX-CALL-DEPTH 200)

;; ---------------------------------------------------------------------------
;; 11. Error handling: every problem is an ember-error with a kind and line
;; ---------------------------------------------------------------------------
(struct ember-error (kind msg line))
(define (fail kind line fmt . args)
  (raise (ember-error kind (apply format fmt args) line)))

;; ---------------------------------------------------------------------------
;; 1. Lexical structure: characters -> tokens #(type value line)
;; ---------------------------------------------------------------------------
(define FIXED-KEYWORDS
  '("if" "then" "elif" "else" "while" "do" "for" "in" "to" "return" "throw"
    "break" "and" "or" "not" "true" "false" "nil"))
(define OPERATORS
  '("==" "!=" "<=" ">=" "&&" "||" "+" "-" "*" "/" "%" "<" ">" "=" "!"
    "(" ")" "," ";"))

(define (keyword-table)            ; spelling typed by the user -> canonical
  (define h (make-hash))
  (for ([(canon spelling) (in-hash KEYWORDS)]) (hash-set! h spelling canon))
  (for ([k FIXED-KEYWORDS]) (unless (hash-has-key? h k) (hash-set! h k k)))
  h)

(define (word-char? c) (or (char-alphabetic? c) (char-numeric? c) (char=? c #\_)))

(define (tokenize src)
  (define kw (keyword-table))
  (define n (string-length src))
  (define tokens '())
  (define line 1)
  (define depth 0)                 ; newlines inside ( ) are ignored
  (define (emit! type val) (set! tokens (cons (vector type val line) tokens)))
  (define (starts-with? s i)
    (and (<= (+ i (string-length s)) n) (string=? s (substring src i (+ i (string-length s))))))
  (define (scan-while pred i)
    (if (and (< i n) (pred (string-ref src i))) (scan-while pred (add1 i)) i))
  (let loop ([i 0])
    (when (< i n)
      (define c (string-ref src i))
      (cond
        [(starts-with? COMMENT i)
         (loop (scan-while (lambda (d) (not (char=? d #\newline))) i))]
        [(char=? c #\newline)
         (when (= depth 0) (emit! 'NEWLINE "\n"))
         (set! line (add1 line))
         (loop (add1 i))]
        [(memv c '(#\space #\tab #\return)) (loop (add1 i))]
        [(char-numeric? c)
         (define j (scan-while char-numeric? i))
         (if (and (< (add1 j) n) (char=? (string-ref src j) #\.)
                  (char-numeric? (string-ref src (add1 j))))
             (let ([k (scan-while char-numeric? (add1 j))])
               (emit! 'NUMBER (exact->inexact (string->number (substring src i k))))
               (loop k))
             (begin (emit! 'NUMBER (string->number (substring src i j)))
                    (loop j)))]
        [(char=? c #\")
         (let scan ([j (add1 i)] [acc '()])
           (cond
             [(or (>= j n) (char=? (string-ref src j) #\newline))
              (fail "LexError" line "unterminated string literal")]
             [(char=? (string-ref src j) #\")
              (emit! 'STRING (list->string (reverse acc)))
              (loop (add1 j))]
             [(and (char=? (string-ref src j) #\\) (< (add1 j) n))
              (define e (string-ref src (add1 j)))
              (scan (+ j 2) (cons (case e [(#\n) #\newline] [(#\t) #\tab] [else e]) acc))]
             [else (scan (add1 j) (cons (string-ref src j) acc))]))]
        [(or (char-alphabetic? c) (char=? c #\_))
         (define j (scan-while word-char? i))
         (define w (substring src i j))
         (if (hash-has-key? kw w) (emit! 'KEYWORD (hash-ref kw w)) (emit! 'IDENT w))
         (loop j)]
        [else
         (define op (for/first ([o OPERATORS] #:when (starts-with? o i)) o))
         (unless op (fail "LexError" line "unexpected character '~a'" c))
         (cond [(string=? op "(") (set! depth (add1 depth))]
               [(string=? op ")") (set! depth (max 0 (sub1 depth)))])
         (emit! 'OP op)
         (loop (+ i (string-length op)))])))
  (emit! 'NEWLINE "\n")
  (emit! 'EOF #f)
  (list->vector (reverse tokens)))

;; ---------------------------------------------------------------------------
;; 2. Syntax: recursive-descent parser -> AST made of lists
;; ---------------------------------------------------------------------------
(define toks (vector))
(define pos 0)
(define (tok) (vector-ref toks pos))
(define (tval) (vector-ref (tok) 1))
(define (tline) (vector-ref (tok) 2))
(define (advance!) (begin0 (tok) (set! pos (add1 pos))))
(define (at? type [val #f])
  (and (eq? (vector-ref (tok) 0) type) (or (not val) (equal? (tval) val))))
(define (at-kw? . names) (and (at? 'KEYWORD) (member (tval) names) #t))
(define (spell k) (hash-ref KEYWORDS k k))
(define (shown t)
  (case (vector-ref t 0)
    [(KEYWORD) (spell (vector-ref t 1))]
    [(NEWLINE) "end of line"]
    [(EOF) "end of file"]
    [else (format "~a" (vector-ref t 1))]))
(define (expect! type [val #f] [what #f])
  (if (at? type val)
      (advance!)
      (fail "SyntaxError" (tline) "expected ~a but found '~a'"
            (or what (format "'~a'" (if (eq? type 'KEYWORD) (spell val) (or val type))))
            (shown (tok)))))
(define (expect-name! what) (vector-ref (expect! 'IDENT #f what) 1))
(define (skip-seps!)
  (when (or (at? 'NEWLINE) (at? 'OP ";")) (advance!) (skip-seps!)))
(define (end-stmt!)
  (cond [(or (at? 'NEWLINE) (at? 'OP ";") (at? 'EOF)) (skip-seps!)]
        [(at-kw? "end" "else" "elif" "catch") (void)]
        [else (fail "SyntaxError" (tline) "unexpected '~a' after statement" (shown (tok)))]))

(define (parse-program!)
  (skip-seps!)
  (let loop ([acc '()])
    (if (at? 'EOF) (reverse acc) (loop (cons (statement!) acc)))))

(define (block! . terms)
  (skip-seps!)
  (let loop ([acc '()])
    (cond [(apply at-kw? terms) (reverse acc)]
          [(at? 'EOF) (fail "SyntaxError" (tline) "missing '~a' to close block" (spell (last terms)))]
          [else (loop (cons (statement!) acc))])))

(define (comma-list! item!)        ; item {, item}
  (let loop ([acc (list (item!))])
    (if (at? 'OP ",") (begin (advance!) (loop (cons (item!) acc))) (reverse acc))))

(define (statement!)
  (define line (tline))
  (define node
    (cond
      [(at-kw? "let")
       (advance!)
       (let ([name (expect-name! "a variable name")])
         (expect! 'OP "=")
         (list 'let name (expression!) line))]
      [(at-kw? "show") (advance!) (list 'show (comma-list! expression!) line)]
      [(at-kw? "if") (advance!) (parse-if!)]
      [(at-kw? "while")
       (advance!)
       (let ([c (expression!)])
         (expect! 'KEYWORD "do")
         (let ([body (block! "end")])
           (expect! 'KEYWORD "end")
           (list 'while c body)))]
      [(at-kw? "func")
       (advance!)
       (let* ([name (expect-name! "a function name")]
              [_ (expect! 'OP "(")]
              [params (if (at? 'OP ")") '()
                          (comma-list! (lambda () (expect-name! "a parameter name"))))]
              [_ (expect! 'OP ")")]
              [body (block! "end")])
         (expect! 'KEYWORD "end")
         (list 'func name params body line))]
      [(at-kw? "return")
       (advance!)
       (list 'return (if (or (at? 'NEWLINE) (at? 'OP ";") (at-kw? "end"))
                         '(lit nil)
                         (expression!)))]
      [(at-kw? "try")
       (advance!)
       (let ([body (block! "catch")])
         (expect! 'KEYWORD "catch")
         (let* ([name (expect-name! "an error variable name")]
                [handler (block! "end")])
           (expect! 'KEYWORD "end")
           (list 'try body name handler)))]
      [(at-kw? "throw") (advance!) (list 'throw (expression!) line)]
      [(and (at? 'IDENT)
            (let ([next (vector-ref toks (add1 pos))])
              (and (eq? (vector-ref next 0) 'OP) (equal? (vector-ref next 1) "="))))
       (let ([name (vector-ref (advance!) 1)])
         (advance!)
         (list 'assign name (expression!) line))]
      [else (list 'expr (expression!))]))
  (end-stmt!)
  node)

(define (parse-if!)
  (define c (expression!))
  (expect! 'KEYWORD "then")
  (let loop ([branches (list (list c (block! "elif" "else" "end")))])
    (cond
      [(at-kw? "elif")
       (advance!)
       (let ([c2 (expression!)])
         (expect! 'KEYWORD "then")
         (loop (cons (list c2 (block! "elif" "else" "end")) branches)))]
      [else
       (let ([other (if (at-kw? "else") (begin (advance!) (block! "end")) #f)])
         (expect! 'KEYWORD "end")
         (list 'if (reverse branches) other))])))

;; Expressions, lowest to highest precedence
(define (expression!) (or-expr!))
(define (or-expr!)
  (let loop ([l (and-expr!)])
    (if (or (at-kw? "or") (at? 'OP "||"))
        (begin (advance!) (loop (list 'logic 'or l (and-expr!))))
        l)))
(define (and-expr!)
  (let loop ([l (not-expr!)])
    (if (or (at-kw? "and") (at? 'OP "&&"))
        (begin (advance!) (loop (list 'logic 'and l (not-expr!))))
        l)))
(define (not-expr!)
  (if (or (at-kw? "not") (at? 'OP "!"))
      (begin (advance!) (list 'not (not-expr!)))
      (comparison!)))
(define (primary!)
  (define t (tok))
  (define (no-expr) (fail "SyntaxError" (vector-ref t 2) "expected an expression but found '~a'" (shown t)))
  (case (vector-ref t 0)
    [(NUMBER STRING) (advance!) (list 'lit (vector-ref t 1))]
    [(IDENT) (advance!) (list 'var (vector-ref t 1) (vector-ref t 2))]
    [(KEYWORD)
     (case (vector-ref t 1)
       [("true") (advance!) '(lit #t)]
       [("false") (advance!) '(lit #f)]
       [("nil") (advance!) '(lit nil)]
       [else (no-expr)])]
    [(OP) (if (equal? (vector-ref t 1) "(")
              (begin (advance!) (let ([e (expression!)]) (expect! 'OP ")") e))
              (no-expr))]
    [else (no-expr)]))
(define (postfix!)                 ; function calls: f(a, b)
  (let loop ([e (primary!)])
    (if (at? 'OP "(")
        (let ([line (tline)])
          (advance!)
          (let ([args (if (at? 'OP ")") '() (comma-list! expression!))])
            (expect! 'OP ")")
            (loop (list 'call e args line))))
        e)))
(define (unary!)
  (if (at? 'OP "-")
      (let ([line (tline)]) (advance!) (list 'neg (unary!) line))
      (postfix!)))
(define ((binary-level next ops))  ; left-associative operator level
  (let loop ([l (next)])
    (if (and (at? 'OP) (member (tval) ops))
        (let* ([line (tline)] [op (vector-ref (advance!) 1)])
          (loop (list 'bin op l (next) line)))
        l)))
(define term! (binary-level unary! '("*" "/" "%")))
(define additive! (binary-level term! '("+" "-")))
(define comparison! (binary-level additive! '("==" "!=" "<" "<=" ">" ">=")))

;; ---------------------------------------------------------------------------
;; 4. Data types: int, float, string, bool (#t/#f), nil ('nil), function
;; ---------------------------------------------------------------------------
(struct func (name params body closure))
(struct builtin (name proc))
(struct ret (val))                 ; used to unwind on `return`

(define (num? v) (and (real? v) (not (boolean? v))))
(define (truthy? v) (not (or (eq? v #f) (eq? v 'nil))))
(define (type-name v)
  (cond [(eq? v 'nil) "nil"] [(boolean? v) "bool"] [(exact-integer? v) "int"]
        [(real? v) "float"] [(string? v) "string"] [else "function"]))
(define (to-text v)
  (cond [(eq? v 'nil) "nil"] [(eq? v #t) "true"] [(eq? v #f) "false"]
        [(real? v) (number->string v)] [(string? v) v]
        [(func? v) (format "<function ~a>" (func-name v))]
        [(builtin? v) (format "<function ~a>" (builtin-name v))]
        [else (format "~a" v)]))

;; ---------------------------------------------------------------------------
;; 5. Variables and scope (chain of environments)
;; 9. Memory management: environments are heap objects reclaimed by Racket's GC
;; ---------------------------------------------------------------------------
(struct env (table parent))
(define (new-env parent) (env (make-hash) parent))
(define (env-declare! e name v line)
  (when (hash-has-key? (env-table e) name)
    (fail "NameError" line "'~a' is already declared in this scope" name))
  (hash-set! (env-table e) name v))
(define (env-find e name)
  (cond [(not e) #f]
        [(hash-has-key? (env-table e) name) e]
        [else (env-find (env-parent e) name)]))
(define (env-lookup e name line)
  (define found (env-find e name))
  (unless found (fail "NameError" line "'~a' is not defined" name))
  (hash-ref (env-table found) name))
(define (env-assign! e name v line)
  (define found (env-find e name))
  (unless found
    (fail "NameError" line "cannot assign to '~a' before it is declared with '~a'" name (spell "let")))
  (hash-set! (env-table found) name v))

;; ---------------------------------------------------------------------------
;; 6. Operators
;; ---------------------------------------------------------------------------
(define (ember-equal? a b)
  (if (and (num? a) (num? b))
      (= a b)
      (and (equal? (type-name a) (type-name b)) (equal? a b))))

(define (binary op a b line)
  (define both-num (and (num? a) (num? b)))
  (cond
    [(equal? op "==") (ember-equal? a b)]
    [(equal? op "!=") (not (ember-equal? a b))]
    [(and (equal? op "+") (or (string? a) (string? b))) (string-append (to-text a) (to-text b))]
    [(member op '("<" "<=" ">" ">="))
     (cond [both-num ((case op [("<") <] [("<=") <=] [(">") >] [else >=]) a b)]
           [(and (string? a) (string? b))
            ((case op [("<") string<?] [("<=") string<=?] [(">") string>?] [else string>=?]) a b)]
           [else (fail "TypeError" line "cannot compare ~a and ~a with '~a'" (type-name a) (type-name b) op)])]
    [(not both-num)
     (fail "TypeError" line "operator '~a' needs numbers, got ~a and ~a" op (type-name a) (type-name b))]
    [(equal? op "+") (+ a b)]
    [(equal? op "-") (- a b)]
    [(equal? op "*") (* a b)]
    [(zero? b) (fail "DivisionByZero" line "cannot divide ~a by zero" (to-text a))]
    [(equal? op "/")
     (if (and INTEGER-DIVISION (exact-integer? a) (exact-integer? b))
         (quotient a b)             ; truncates toward zero
         (exact->inexact (/ a b)))]
    [else                           ; "%"
     (if (and (exact-integer? a) (exact-integer? b))
         (remainder a b)
         (let ([x (exact->inexact a)] [y (exact->inexact b)])
           (- x (* y (truncate (/ x y))))))]))

;; ---------------------------------------------------------------------------
;; 10. Libraries: built-in functions (each receives the call's line first)
;; ---------------------------------------------------------------------------
(define (need-num name v line)
  (unless (num? v) (fail "TypeError" line "~a() needs a number, got ~a" name (type-name v))))
(define BUILTINS
  (list
   (cons "type" (lambda (line v) (type-name v)))
   (cons "str" (lambda (line v) (to-text v)))
   (cons "abs" (lambda (line v) (need-num "abs" v line) (abs v)))
   (cons "sqrt" (lambda (line v)
                  (need-num "sqrt" v line)
                  (when (negative? v) (fail "ValueError" line "sqrt() of a negative number"))
                  (sqrt (exact->inexact v))))
   (cons "max" (lambda (line a . more)
                 (for ([x (cons a more)]) (need-num "max" x line)) (apply max a more)))
   (cons "min" (lambda (line a . more)
                 (for ([x (cons a more)]) (need-num "min" x line)) (apply min a more)))
   (cons "int" (lambda (line v)
                 (cond [(num? v) (exact-truncate v)]
                       [(and (string? v) (exact-integer? (string->number (string-trim v))))
                        (string->number (string-trim v))]
                       [else (fail "ValueError" line "cannot convert ~a to int" (to-text v))])))))

;; ---------------------------------------------------------------------------
;; 3. Semantics: execute statements and evaluate expressions
;; 7. Control flow and 8. Functions live here
;; ---------------------------------------------------------------------------
(define call-depth 0)

(define (exec-block stmts e) (for ([s stmts]) (exec s e)))

(define (exec s e)
  (match s
    [(list 'let name x line) (env-declare! e name (evaluate x e) line)]
    [(list 'assign name x line) (env-assign! e name (evaluate x e) line)]
    [(list 'show xs line)
     (displayln (string-join (for/list ([x xs]) (to-text (evaluate x e))) " "))]
    [(list 'if branches other)
     (let loop ([bs branches])
       (cond [(null? bs) (when other (exec-block other (new-env e)))]
             [(truthy? (evaluate (first (car bs)) e)) (exec-block (second (car bs)) (new-env e))]
             [else (loop (cdr bs))]))]
    [(list 'while c body)
     (let loop ()
       (when (truthy? (evaluate c e))
         (exec-block body (new-env e))
         (loop)))]
    [(list 'func name params body line) (env-declare! e name (func name params body e) line)]
    [(list 'return x) (raise (ret (evaluate x e)))]
    [(list 'throw x line) (fail "UserError" line "~a" (to-text (evaluate x e)))]
    [(list 'try body name handler)
     (with-handlers ([ember-error?
                      (lambda (err)
                        (define h (new-env e))
                        (env-declare! h name (format "~a: ~a" (ember-error-kind err) (ember-error-msg err)) #f)
                        (exec-block handler h))])
       (exec-block body (new-env e)))]
    [(list 'expr x) (evaluate x e)]))

(define (evaluate x e)
  (match x
    [(list 'lit v) v]
    [(list 'var name line) (env-lookup e name line)]
    [(list 'neg y line)
     (let ([v (evaluate y e)])
       (if (num? v) (- v) (fail "TypeError" line "cannot negate a ~a" (type-name v))))]
    [(list 'not y) (not (truthy? (evaluate y e)))]
    [(list 'logic 'and l r) (let ([a (evaluate l e)]) (if (truthy? a) (evaluate r e) a))]
    [(list 'logic 'or l r) (let ([a (evaluate l e)]) (if (truthy? a) a (evaluate r e)))]
    [(list 'bin op l r line) (binary op (evaluate l e) (evaluate r e) line)]
    [(list 'call f args line)
     (call-fn (evaluate f e) (for/list ([a args]) (evaluate a e)) line)]))

(define (call-fn f args line)
  (cond
    [(builtin? f)
     (unless (procedure-arity-includes? (builtin-proc f) (add1 (length args)))
       (fail "TypeError" line "~a() was given ~a argument(s)" (builtin-name f) (length args)))
     (apply (builtin-proc f) line args)]
    [(func? f)
     (unless (= (length args) (length (func-params f)))
       (fail "TypeError" line "~a() expects ~a argument(s), got ~a"
             (func-name f) (length (func-params f)) (length args)))
     (when (>= call-depth MAX-CALL-DEPTH)
       (fail "StackOverflow" line "more than ~a nested calls" MAX-CALL-DEPTH))
     (define fe (new-env (func-closure f)))
     (for ([p (func-params f)] [a args]) (env-declare! fe p a line))
     (dynamic-wind
      (lambda () (set! call-depth (add1 call-depth)))
      (lambda () (with-handlers ([ret? ret-val]) (exec-block (func-body f) fe) 'nil))
      (lambda () (set! call-depth (sub1 call-depth))))]
    [else (fail "TypeError" line "a ~a is not callable" (type-name f))]))

;; ---------------------------------------------------------------------------
;; Running programs
;; ---------------------------------------------------------------------------
(define (run-ember src)
  (set! toks (tokenize src))
  (set! pos 0)
  (set! call-depth 0)
  (define program (parse-program!))
  (define globals (new-env #f))
  (for ([b BUILTINS]) (hash-set! (env-table globals) (car b) (builtin (car b) (cdr b))))
  (with-handlers ([ret? (lambda (r) (fail "SyntaxError" #f "'return' outside a function"))])
    (exec-block program globals)))

(define (run-file path)
  (with-handlers ([ember-error?
                   (lambda (err)
                     (flush-output)
                     (eprintf "Error ~a~a: ~a\n"
                              (if (ember-error-line err) (format "[line ~a] " (ember-error-line err)) "")
                              (ember-error-kind err) (ember-error-msg err))
                     #f)])
    (run-ember (file->string path))
    #t))

(provide run-ember run-file)

(module+ main
  (define args (current-command-line-arguments))
  (define path (if (> (vector-length args) 0) (vector-ref args 0) PROGRAM-FILE))
  (void (run-file path)))
