#!/usr/bin/env python3
"""
Ember - a small, readable programming language.
Interpreter written in Python 3 (no third-party packages).

Pipeline:   source text --> Lexer --> tokens --> Parser --> AST --> Interpreter
Usage:
    python ember.py program.emb          run a program
    python ember.py                      interactive REPL
    python ember.py --tokens program.emb show the token stream (lexical structure)
    python ember.py --ast program.emb    show the abstract syntax tree (syntax)

CMPSC 460 - Principles of Programming Languages
"""

import math
import sys

# --- BEGIN CONFIG ---
# Language configuration. The "Language Creator AI" website regenerates this
# block from the user's design choices, so the same interpreter can run a
# language with different keyword spellings.
LANGUAGE_NAME = "Ember"
FILE_EXTENSION = ".emb"
KEYWORDS = {
    "let": "let",       # variable declaration
    "show": "show",     # output statement
    "func": "func",     # function declaration
    "end": "end",       # closes every block
    "try": "try",       # start protected block
    "catch": "catch",   # error handler
}
COMMENT = "#"           # line comment marker
INTEGER_DIVISION = True  # int / int -> int (20 / 5 = 4); False -> always float
# --- END CONFIG ---

# Keywords that are fixed in every generated language.
FIXED_KEYWORDS = [
    "if", "then", "elif", "else", "while", "do", "for", "in", "to",
    "return", "throw", "break", "and", "or", "not", "true", "false", "nil",
]
MAX_CALL_DEPTH = 200


# =============================================================================
# 11. ERROR HANDLING - every problem is reported as an EmberError with a kind
# =============================================================================
class EmberError(Exception):
    """An error in an Ember program (lexical, syntax or runtime)."""

    def __init__(self, kind, message, line=None):
        super().__init__(message)
        self.kind = kind        # e.g. "SyntaxError", "DivisionByZero"
        self.message = message
        self.line = line

    def __str__(self):
        where = f"[line {self.line}] " if self.line else ""
        return f"{where}{self.kind}: {self.message}"


# =============================================================================
# 1. LEXICAL STRUCTURE - the Lexer turns characters into tokens
# =============================================================================
class Token:
    def __init__(self, type_, value, line):
        self.type = type_    # NUMBER, STRING, IDENT, KEYWORD, OP, NEWLINE, EOF
        self.value = value
        self.line = line

    def __repr__(self):
        return f"{self.line:>3}  {self.type:<8} {self.value!r}"


# Longest operators first so "<=" is matched before "<".
OPERATORS = ["==", "!=", "<=", ">=", "&&", "||",
             "+", "-", "*", "/", "%", "<", ">", "=", "!",
             "(", ")", "[", "]", ",", ";"]


class Lexer:
    def __init__(self, source):
        self.src = source
        self.pos = 0
        self.line = 1
        self.depth = 0  # newlines inside ( ) or [ ] are ignored
        # Map the *spelling* the programmer types to the canonical keyword.
        self.keywords = {spelling: canon for canon, spelling in KEYWORDS.items()}
        for kw in FIXED_KEYWORDS:
            self.keywords.setdefault(kw, kw)

    def peek(self, offset=0):
        i = self.pos + offset
        return self.src[i] if i < len(self.src) else ""

    def tokenize(self):
        tokens = []
        while self.pos < len(self.src):
            ch = self.peek()
            if self.src.startswith(COMMENT, self.pos):          # comment
                while self.pos < len(self.src) and self.peek() != "\n":
                    self.pos += 1
            elif ch == "\n":                                      # newline
                if self.depth == 0:
                    tokens.append(Token("NEWLINE", "\n", self.line))
                self.line += 1
                self.pos += 1
            elif ch in " \t\r":                                   # whitespace
                self.pos += 1
            elif ch.isdigit():                                    # number
                tokens.append(self.number())
            elif ch == '"':                                       # string
                tokens.append(self.string())
            elif ch.isalpha() or ch == "_":                       # word
                tokens.append(self.word())
            else:                                                 # operator
                for op in OPERATORS:
                    if self.src.startswith(op, self.pos):
                        if op in "([":
                            self.depth += 1
                        elif op in ")]":
                            self.depth = max(0, self.depth - 1)
                        tokens.append(Token("OP", op, self.line))
                        self.pos += len(op)
                        break
                else:
                    raise EmberError("LexError", f"unexpected character {ch!r}", self.line)
        tokens.append(Token("NEWLINE", "\n", self.line))
        tokens.append(Token("EOF", None, self.line))
        return tokens

    def number(self):
        start = self.pos
        while self.peek().isdigit():
            self.pos += 1
        if self.peek() == "." and self.peek(1).isdigit():
            self.pos += 1
            while self.peek().isdigit():
                self.pos += 1
            return Token("NUMBER", float(self.src[start:self.pos]), self.line)
        return Token("NUMBER", int(self.src[start:self.pos]), self.line)

    def string(self):
        line = self.line
        self.pos += 1  # opening quote
        out = []
        escapes = {"n": "\n", "t": "\t", '"': '"', "\\": "\\"}
        while True:
            ch = self.peek()
            if ch == "" or ch == "\n":
                raise EmberError("LexError", "unterminated string literal", line)
            self.pos += 1
            if ch == '"':
                return Token("STRING", "".join(out), line)
            if ch == "\\":
                esc = self.peek()
                self.pos += 1
                if esc not in escapes:
                    raise EmberError("LexError", f"unknown escape \\{esc}", line)
                out.append(escapes[esc])
            else:
                out.append(ch)

    def word(self):
        start = self.pos
        while self.peek().isalnum() or self.peek() == "_":
            self.pos += 1
        text = self.src[start:self.pos]
        if text in self.keywords:
            return Token("KEYWORD", self.keywords[text], self.line)
        return Token("IDENT", text, self.line)


# =============================================================================
# 2. SYNTAX - a recursive-descent Parser builds an Abstract Syntax Tree (AST)
# =============================================================================
class Node:
    """Generic AST node: Node('Binary', line, op='+', left=..., right=...)."""

    def __init__(self, kind, line, **fields):
        self.kind = kind
        self.line = line
        self.__dict__.update(fields)

    def fields(self):
        return {k: v for k, v in self.__dict__.items() if k not in ("kind", "line")}


class Parser:
    def __init__(self, tokens):
        self.tokens = tokens
        self.i = 0

    # -- helpers --------------------------------------------------------------
    @property
    def tok(self):
        return self.tokens[self.i]

    def at(self, type_, value=None):
        t = self.tok
        return t.type == type_ and (value is None or t.value == value)

    def at_kw(self, *names):
        return self.tok.type == "KEYWORD" and self.tok.value in names

    def advance(self):
        t = self.tok
        self.i += 1
        return t

    def expect(self, type_, value=None, what=None):
        if self.at(type_, value):
            return self.advance()
        shown = KEYWORDS.get(value, value) if type_ == "KEYWORD" else value
        expected = what or repr(shown or type_)
        found = "end of line" if self.tok.type == "NEWLINE" else repr(display_token(self.tok))
        raise EmberError("SyntaxError", f"expected {expected} but found {found}", self.tok.line)

    def skip_separators(self):
        while self.at("NEWLINE") or self.at("OP", ";"):
            self.advance()

    def end_statement(self):
        if self.at("NEWLINE") or self.at("OP", ";") or self.at("EOF"):
            self.skip_separators()
        elif not self.at_kw("end", "else", "elif", "catch"):
            raise EmberError("SyntaxError",
                             f"unexpected {display_token(self.tok)!r} after statement",
                             self.tok.line)

    # -- program and blocks -----------------------------------------------------
    def parse_program(self):
        self.skip_separators()
        body = []
        while not self.at("EOF"):
            body.append(self.statement())
        return Node("Program", 1, body=body)

    def block(self, *terminators):
        """Statements until one of the terminator keywords (not consumed)."""
        self.skip_separators()
        body = []
        while not self.at_kw(*terminators):
            if self.at("EOF"):
                names = " or ".join(repr(KEYWORDS.get(t, t)) for t in terminators)
                raise EmberError("SyntaxError", f"missing {names} to close block", self.tok.line)
            body.append(self.statement())
        return body

    # -- statements ---------------------------------------------------------------
    def statement(self):
        t = self.tok
        if t.type == "KEYWORD":
            handler = {
                "let": self.let_stmt, "show": self.show_stmt, "if": self.if_stmt,
                "while": self.while_stmt, "for": self.for_stmt, "func": self.func_decl,
                "return": self.return_stmt, "try": self.try_stmt,
                "throw": self.throw_stmt, "break": self.break_stmt,
            }.get(t.value)
            if handler:
                node = handler()
                self.end_statement()
                return node
        node = self.expr_or_assign()
        self.end_statement()
        return node

    def let_stmt(self):
        line = self.advance().line
        name = self.expect("IDENT", what="a variable name").value
        self.expect("OP", "=")
        return Node("Let", line, name=name, value=self.expression())

    def show_stmt(self):
        line = self.advance().line
        values = [self.expression()]
        while self.at("OP", ","):
            self.advance()
            values.append(self.expression())
        return Node("Show", line, values=values)

    def if_stmt(self):
        line = self.advance().line
        branches = []
        cond = self.expression()
        self.expect("KEYWORD", "then")
        branches.append((cond, self.block("elif", "else", "end")))
        while self.at_kw("elif"):
            self.advance()
            cond = self.expression()
            self.expect("KEYWORD", "then")
            branches.append((cond, self.block("elif", "else", "end")))
        otherwise = None
        if self.at_kw("else"):
            self.advance()
            otherwise = self.block("end")
        self.expect("KEYWORD", "end")
        return Node("If", line, branches=branches, otherwise=otherwise)

    def while_stmt(self):
        line = self.advance().line
        cond = self.expression()
        self.expect("KEYWORD", "do")
        body = self.block("end")
        self.expect("KEYWORD", "end")
        return Node("While", line, cond=cond, body=body)

    def for_stmt(self):
        line = self.advance().line
        var = self.expect("IDENT", what="a loop variable").value
        self.expect("KEYWORD", "in")
        start = self.expression()
        self.expect("KEYWORD", "to")
        stop = self.expression()
        self.expect("KEYWORD", "do")
        body = self.block("end")
        self.expect("KEYWORD", "end")
        return Node("For", line, var=var, start=start, stop=stop, body=body)

    def func_decl(self):
        line = self.advance().line
        name = self.expect("IDENT", what="a function name").value
        self.expect("OP", "(")
        params = []
        if not self.at("OP", ")"):
            params.append(self.expect("IDENT", what="a parameter name").value)
            while self.at("OP", ","):
                self.advance()
                params.append(self.expect("IDENT", what="a parameter name").value)
        self.expect("OP", ")")
        body = self.block("end")
        self.expect("KEYWORD", "end")
        return Node("Func", line, name=name, params=params, body=body)

    def return_stmt(self):
        line = self.advance().line
        value = None
        if not (self.at("NEWLINE") or self.at("OP", ";") or self.at_kw("end")):
            value = self.expression()
        return Node("Return", line, value=value)

    def try_stmt(self):
        line = self.advance().line
        body = self.block("catch")
        self.expect("KEYWORD", "catch")
        err_name = self.expect("IDENT", what="an error variable name").value
        handler = self.block("end")
        self.expect("KEYWORD", "end")
        return Node("Try", line, body=body, err_name=err_name, handler=handler)

    def throw_stmt(self):
        line = self.advance().line
        return Node("Throw", line, value=self.expression())

    def break_stmt(self):
        return Node("Break", self.advance().line)

    def expr_or_assign(self):
        line = self.tok.line
        target = self.expression()
        if self.at("OP", "="):
            self.advance()
            if target.kind not in ("Var", "Index"):
                raise EmberError("SyntaxError", "invalid assignment target", line)
            return Node("Assign", line, target=target, value=self.expression())
        return Node("ExprStmt", line, expr=target)

    # -- expressions (lowest to highest precedence) -------------------------------
    def expression(self):
        return self.or_expr()

    def or_expr(self):
        left = self.and_expr()
        while self.at_kw("or") or self.at("OP", "||"):
            line = self.advance().line
            left = Node("Logical", line, op="or", left=left, right=self.and_expr())
        return left

    def and_expr(self):
        left = self.not_expr()
        while self.at_kw("and") or self.at("OP", "&&"):
            line = self.advance().line
            left = Node("Logical", line, op="and", left=left, right=self.not_expr())
        return left

    def not_expr(self):
        if self.at_kw("not") or self.at("OP", "!"):
            line = self.advance().line
            return Node("Unary", line, op="not", operand=self.not_expr())
        return self.comparison()

    def comparison(self):
        left = self.additive()
        while self.tok.type == "OP" and self.tok.value in ("==", "!=", "<", "<=", ">", ">="):
            op = self.advance()
            left = Node("Binary", op.line, op=op.value, left=left, right=self.additive())
        return left

    def additive(self):
        left = self.term()
        while self.tok.type == "OP" and self.tok.value in ("+", "-"):
            op = self.advance()
            left = Node("Binary", op.line, op=op.value, left=left, right=self.term())
        return left

    def term(self):
        left = self.unary()
        while self.tok.type == "OP" and self.tok.value in ("*", "/", "%"):
            op = self.advance()
            left = Node("Binary", op.line, op=op.value, left=left, right=self.unary())
        return left

    def unary(self):
        if self.at("OP", "-"):
            line = self.advance().line
            return Node("Unary", line, op="-", operand=self.unary())
        return self.postfix()

    def postfix(self):
        expr = self.primary()
        while True:
            if self.at("OP", "("):
                line = self.advance().line
                args = []
                if not self.at("OP", ")"):
                    args.append(self.expression())
                    while self.at("OP", ","):
                        self.advance()
                        args.append(self.expression())
                self.expect("OP", ")")
                expr = Node("Call", line, callee=expr, args=args)
            elif self.at("OP", "["):
                line = self.advance().line
                index = self.expression()
                self.expect("OP", "]")
                expr = Node("Index", line, target=expr, index=index)
            else:
                return expr

    def primary(self):
        t = self.tok
        if t.type in ("NUMBER", "STRING"):
            self.advance()
            return Node("Literal", t.line, value=t.value)
        if t.type == "KEYWORD" and t.value in ("true", "false", "nil"):
            self.advance()
            return Node("Literal", t.line, value={"true": True, "false": False, "nil": None}[t.value])
        if t.type == "IDENT":
            self.advance()
            return Node("Var", t.line, name=t.value)
        if self.at("OP", "("):
            self.advance()
            expr = self.expression()
            self.expect("OP", ")")
            return expr
        if self.at("OP", "["):
            self.advance()
            items = []
            if not self.at("OP", "]"):
                items.append(self.expression())
                while self.at("OP", ","):
                    self.advance()
                    items.append(self.expression())
            self.expect("OP", "]")
            return Node("List", t.line, items=items)
        found = "end of line" if t.type == "NEWLINE" else repr(display_token(t))
        raise EmberError("SyntaxError", f"expected an expression but found {found}", t.line)


def display_token(tok):
    """How a token looked in the source (keywords use the user's spelling)."""
    if tok.type == "KEYWORD":
        return KEYWORDS.get(tok.value, tok.value)
    if tok.type == "EOF":
        return "end of file"
    return tok.value


# =============================================================================
# 4. DATA TYPES - Ember values are mapped onto Python values
#    int, float, string, bool, nil (None), list, function
# =============================================================================
def type_name(v):
    if v is None:
        return "nil"
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, int):
        return "int"
    if isinstance(v, float):
        return "float"
    if isinstance(v, str):
        return "string"
    if isinstance(v, list):
        return "list"
    return "function"


def to_text(v, quote=False):
    """Format a value the way Ember displays it."""
    if v is None:
        return "nil"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, float):
        return repr(v)
    if isinstance(v, str):
        return '"' + v + '"' if quote else v
    if isinstance(v, list):
        return "[" + ", ".join(to_text(x, quote=True) for x in v) + "]"
    if isinstance(v, (Function, Builtin)):
        return f"<function {v.name}>"
    return str(v)


def truthy(v):
    """Only false and nil are false; everything else is true."""
    return not (v is None or v is False)


def is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


# =============================================================================
# 5. VARIABLES AND SCOPE - lexical (block) scope via a chain of environments
# 9. MEMORY MANAGEMENT  - environments are ordinary objects; when nothing
#    refers to them any more Python's garbage collector reclaims them.
# =============================================================================
class Environment:
    def __init__(self, parent=None):
        self.values = {}
        self.parent = parent

    def declare(self, name, value, line):
        if name in self.values:
            raise EmberError("NameError", f"'{name}' is already declared in this scope", line)
        self.values[name] = value

    def lookup(self, name, line):
        env = self
        while env is not None:
            if name in env.values:
                return env.values[name]
            env = env.parent
        raise EmberError("NameError", f"'{name}' is not defined", line)

    def assign(self, name, value, line):
        env = self
        while env is not None:
            if name in env.values:
                env.values[name] = value
                return
            env = env.parent
        raise EmberError("NameError",
                         f"cannot assign to '{name}' before it is declared with '{KEYWORDS['let']}'",
                         line)


# =============================================================================
# 8. FUNCTIONS - user functions are closures; built-ins wrap Python functions
# =============================================================================
class Function:
    def __init__(self, name, params, body, closure):
        self.name = name
        self.params = params
        self.body = body
        self.closure = closure  # environment where the function was defined


class Builtin:
    def __init__(self, name, arity, fn):
        self.name = name
        self.arity = arity      # int, or (min, max)
        self.fn = fn


class ReturnSignal(Exception):
    def __init__(self, value):
        self.value = value


class BreakSignal(Exception):
    pass


# =============================================================================
# 10. LIBRARIES - the standard library of built-in functions
# =============================================================================
def _need(cond, kind, msg):
    if not cond:
        raise EmberError(kind, msg)


def _int(v):
    if is_number(v):
        return int(v)
    if isinstance(v, str):
        try:
            return int(v.strip())
        except ValueError:
            raise EmberError("ValueError", f"cannot convert {v!r} to int")
    raise EmberError("TypeError", f"cannot convert {type_name(v)} to int")


def _float(v):
    if is_number(v):
        return float(v)
    if isinstance(v, str):
        try:
            return float(v.strip())
        except ValueError:
            raise EmberError("ValueError", f"cannot convert {v!r} to float")
    raise EmberError("TypeError", f"cannot convert {type_name(v)} to float")


def _len(v):
    _need(isinstance(v, (str, list)), "TypeError", f"len() needs a string or list, not {type_name(v)}")
    return len(v)


def _sqrt(v):
    _need(is_number(v), "TypeError", "sqrt() needs a number")
    _need(v >= 0, "ValueError", "sqrt() of a negative number")
    return math.sqrt(v)


def _numeric(name, fn):
    def wrapper(*args):
        for a in args:
            _need(is_number(a), "TypeError", f"{name}() needs numbers, got {type_name(a)}")
        return fn(*args)
    return wrapper


def _push(lst, item):
    _need(isinstance(lst, list), "TypeError", "push() needs a list")
    lst.append(item)
    return lst


def _pop(lst):
    _need(isinstance(lst, list), "TypeError", "pop() needs a list")
    _need(len(lst) > 0, "IndexError", "pop() from an empty list")
    return lst.pop()


def _ask(prompt=""):
    return input(to_text(prompt))


BUILTINS = {
    "len": Builtin("len", 1, _len),
    "str": Builtin("str", 1, lambda v: to_text(v)),
    "int": Builtin("int", 1, _int),
    "float": Builtin("float", 1, _float),
    "type": Builtin("type", 1, type_name),
    "abs": Builtin("abs", 1, _numeric("abs", abs)),
    "max": Builtin("max", (1, 99), _numeric("max", max)),
    "min": Builtin("min", (1, 99), _numeric("min", min)),
    "pow": Builtin("pow", 2, _numeric("pow", lambda a, b: a ** b)),
    "round": Builtin("round", 1, _numeric("round", round)),
    "sqrt": Builtin("sqrt", 1, _sqrt),
    "push": Builtin("push", 2, _push),
    "pop": Builtin("pop", 1, _pop),
    "upper": Builtin("upper", 1, lambda s: to_text(s).upper()),
    "lower": Builtin("lower", 1, lambda s: to_text(s).lower()),
    "ask": Builtin("ask", (0, 1), _ask),
}


# =============================================================================
# 3. SEMANTICS - the Interpreter walks the AST and gives each node its meaning
# =============================================================================
class Interpreter:
    def __init__(self, out=None):
        self.globals = Environment()
        for name, fn in BUILTINS.items():
            self.globals.values[name] = fn
        self.depth = 0
        self.out = out or (lambda text: print(text))

    def run(self, source):
        tokens = Lexer(source).tokenize()
        program = Parser(tokens).parse_program()
        self.exec_block(program.body, self.globals)

    # -- statements ---------------------------------------------------------------
    def exec_block(self, statements, env):
        for stmt in statements:
            self.execute(stmt, env)

    def execute(self, node, env):
        k = node.kind
        if k == "Let":
            env.declare(node.name, self.evaluate(node.value, env), node.line)
        elif k == "Assign":
            value = self.evaluate(node.value, env)
            if node.target.kind == "Var":
                env.assign(node.target.name, value, node.line)
            else:
                lst = self.evaluate(node.target.target, env)
                idx = self.check_index(lst, self.evaluate(node.target.index, env), node.line)
                lst[idx] = value
        elif k == "Show":
            self.out(" ".join(to_text(self.evaluate(v, env)) for v in node.values))
        elif k == "If":
            for cond, body in node.branches:
                if truthy(self.evaluate(cond, env)):
                    self.exec_block(body, Environment(env))
                    return
            if node.otherwise is not None:
                self.exec_block(node.otherwise, Environment(env))
        elif k == "While":
            try:
                while truthy(self.evaluate(node.cond, env)):
                    self.exec_block(node.body, Environment(env))
            except BreakSignal:
                pass
        elif k == "For":
            start, stop = self.evaluate(node.start, env), self.evaluate(node.stop, env)
            if not (isinstance(start, int) and isinstance(stop, int)) or isinstance(start, bool):
                raise EmberError("TypeError", "for-loop bounds must be integers", node.line)
            try:
                for i in range(start, stop + 1):
                    loop_env = Environment(env)
                    loop_env.declare(node.var, i, node.line)
                    self.exec_block(node.body, loop_env)
            except BreakSignal:
                pass
        elif k == "Func":
            env.declare(node.name, Function(node.name, node.params, node.body, env), node.line)
        elif k == "Return":
            raise ReturnSignal(None if node.value is None else self.evaluate(node.value, env))
        elif k == "Break":
            raise BreakSignal()
        elif k == "Throw":
            raise EmberError("UserError", to_text(self.evaluate(node.value, env)), node.line)
        elif k == "Try":
            try:
                self.exec_block(node.body, Environment(env))
            except EmberError as err:
                handler_env = Environment(env)
                handler_env.declare(node.err_name, f"{err.kind}: {err.message}", node.line)
                self.exec_block(node.handler, handler_env)
        elif k == "ExprStmt":
            self.evaluate(node.expr, env)
        else:
            raise EmberError("InternalError", f"unknown statement {k}", node.line)

    # -- expressions --------------------------------------------------------------
    def evaluate(self, node, env):
        k = node.kind
        if k == "Literal":
            return node.value
        if k == "Var":
            return env.lookup(node.name, node.line)
        if k == "List":
            return [self.evaluate(item, env) for item in node.items]
        if k == "Unary":
            v = self.evaluate(node.operand, env)
            if node.op == "not":
                return not truthy(v)
            if not is_number(v):
                raise EmberError("TypeError", f"cannot negate a {type_name(v)}", node.line)
            return -v
        if k == "Logical":                     # short-circuit evaluation
            left = self.evaluate(node.left, env)
            if node.op == "and":
                return self.evaluate(node.right, env) if truthy(left) else left
            return left if truthy(left) else self.evaluate(node.right, env)
        if k == "Binary":
            return self.binary(node.op, self.evaluate(node.left, env),
                               self.evaluate(node.right, env), node.line)
        if k == "Index":
            target = self.evaluate(node.target, env)
            idx = self.check_index(target, self.evaluate(node.index, env), node.line)
            return target[idx]
        if k == "Call":
            return self.call(self.evaluate(node.callee, env),
                             [self.evaluate(a, env) for a in node.args], node.line)
        raise EmberError("InternalError", f"unknown expression {k}", node.line)

    # 6. OPERATORS ----------------------------------------------------------------
    def binary(self, op, a, b, line):
        if op == "==":
            return a == b and type_name(a) == type_name(b) or (is_number(a) and is_number(b) and a == b)
        if op == "!=":
            return not self.binary("==", a, b, line)
        if op == "+" and (isinstance(a, str) or isinstance(b, str)):
            return to_text(a) + to_text(b)        # string concatenation
        if op == "+" and isinstance(a, list) and isinstance(b, list):
            return a + b
        if op in ("<", "<=", ">", ">="):
            if not ((is_number(a) and is_number(b)) or (isinstance(a, str) and isinstance(b, str))):
                raise EmberError("TypeError",
                                 f"cannot compare {type_name(a)} and {type_name(b)} with '{op}'", line)
            return {"<": a < b, "<=": a <= b, ">": a > b, ">=": a >= b}[op]
        if not (is_number(a) and is_number(b)):
            raise EmberError("TypeError",
                             f"operator '{op}' needs numbers, got {type_name(a)} and {type_name(b)}", line)
        if op == "+":
            return a + b
        if op == "-":
            return a - b
        if op == "*":
            return a * b
        if op in ("/", "%") and b == 0:
            raise EmberError("DivisionByZero", f"cannot divide {to_text(a)} by zero", line)
        if op == "/":
            if INTEGER_DIVISION and isinstance(a, int) and isinstance(b, int):
                q = abs(a) // abs(b)              # truncate toward zero, like C/Java
                return q if (a >= 0) == (b >= 0) else -q
            return a / b
        if op == "%":
            return math.fmod(a, b) if isinstance(a, float) or isinstance(b, float) else a - b * int(a / b)
        raise EmberError("InternalError", f"unknown operator {op}", line)

    def check_index(self, target, idx, line):
        if not isinstance(target, (list, str)):
            raise EmberError("TypeError", f"cannot index a {type_name(target)}", line)
        if not isinstance(idx, int) or isinstance(idx, bool):
            raise EmberError("TypeError", "index must be an integer", line)
        if not 0 <= idx < len(target):
            raise EmberError("IndexError", f"index {idx} is out of range (length {len(target)})", line)
        return idx

    def call(self, fn, args, line):
        if isinstance(fn, Builtin):
            lo, hi = (fn.arity, fn.arity) if isinstance(fn.arity, int) else fn.arity
            if not lo <= len(args) <= hi:
                raise EmberError("TypeError", f"{fn.name}() expects {fn.arity} argument(s), got {len(args)}", line)
            try:
                return fn.fn(*args)
            except EmberError as e:
                e.line = e.line or line
                raise
        if not isinstance(fn, Function):
            raise EmberError("TypeError", f"a {type_name(fn)} is not callable", line)
        if len(args) != len(fn.params):
            raise EmberError("TypeError",
                             f"{fn.name}() expects {len(fn.params)} argument(s), got {len(args)}", line)
        if self.depth >= MAX_CALL_DEPTH:
            raise EmberError("StackOverflow", f"more than {MAX_CALL_DEPTH} nested calls", line)
        env = Environment(fn.closure)              # new scope for this call
        for name, value in zip(fn.params, args):
            env.declare(name, value, line)
        self.depth += 1
        try:
            self.exec_block(fn.body, env)
            return None
        except ReturnSignal as r:
            return r.value
        finally:
            self.depth -= 1


# =============================================================================
# Command-line interface
# =============================================================================
def print_ast(node, indent=0):
    pad = "  " * indent
    if isinstance(node, Node):
        print(f"{pad}{node.kind} (line {node.line})")
        for key, value in node.fields().items():
            if isinstance(value, (Node, list, tuple)):
                print(f"{pad}  {key}:")
                print_ast(value, indent + 2)
            else:
                print(f"{pad}  {key}: {value!r}")
    elif isinstance(node, (list, tuple)):
        for item in node:
            print_ast(item, indent)
    elif node is not None:
        print(f"{pad}{node!r}")


def repl():
    print(f"{LANGUAGE_NAME} REPL - type 'exit' to quit")
    interp = Interpreter()
    buffer = []
    while True:
        try:
            line = input("... " if buffer else ">>> ")
        except EOFError:
            print()
            return
        if not buffer and line.strip() == "exit":
            return
        buffer.append(line)
        source = "\n".join(buffer)
        try:
            interp.run(source)
            buffer = []
        except EmberError as err:
            if err.kind == "SyntaxError" and "missing" in err.message:
                continue  # block not finished yet - keep reading lines
            print(f"Error {err}")
            buffer = []


def main(argv):
    sys.setrecursionlimit(10000)
    if len(argv) == 1:
        repl()
        return 0
    mode, path = ("run", argv[1]) if len(argv) == 2 else (argv[1], argv[2])
    try:
        with open(path, encoding="utf-8") as f:
            source = f.read()
    except OSError as e:
        print(f"Cannot open {path}: {e.strerror}", file=sys.stderr)
        return 2
    try:
        if mode == "--tokens":
            for tok in Lexer(source).tokenize():
                print(tok)
        elif mode == "--ast":
            print_ast(Parser(Lexer(source).tokenize()).parse_program())
        elif mode == "run":
            Interpreter().run(source)
        else:
            print(__doc__)
            return 2
    except EmberError as err:
        sys.stdout.flush()
        print(f"Error {err}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
