"""Unit tests for the Ember interpreter.  Run:  python -m unittest discover tests"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import ember  # noqa: E402

HERE = os.path.dirname(__file__)


def run(source):
    lines = []
    ember.Interpreter(out=lines.append).run(source)
    return lines


class TestCalculator(unittest.TestCase):
    def test_required_calculator_program(self):
        with open(os.path.join(HERE, "..", "examples", "calculator.emb")) as f:
            self.assertEqual(run(f.read()), [
                "Addition: 25", "Subtraction: 15", "Multiplication: 100", "Division: 4"])

    def test_division_by_zero_is_reported(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("let a = 20\nlet b = 0\nshow a / b")
        self.assertEqual(ctx.exception.kind, "DivisionByZero")
        self.assertEqual(ctx.exception.line, 3)

    def test_division_by_zero_can_be_caught(self):
        out = run("try\n show 20 / 0\ncatch e\n show \"caught\", e\nend")
        self.assertEqual(out, ["caught DivisionByZero: cannot divide 20 by zero"])


class TestLexer(unittest.TestCase):
    def test_token_kinds(self):
        toks = ember.Lexer('let x = 3.5 # comment\nshow "hi"').tokenize()
        kinds = [(t.type, t.value) for t in toks]
        self.assertEqual(kinds[:4], [("KEYWORD", "let"), ("IDENT", "x"), ("OP", "="), ("NUMBER", 3.5)])
        self.assertIn(("STRING", "hi"), kinds)

    def test_unterminated_string(self):
        with self.assertRaises(ember.EmberError) as ctx:
            ember.Lexer('show "oops').tokenize()
        self.assertEqual(ctx.exception.kind, "LexError")

    def test_bad_character(self):
        with self.assertRaises(ember.EmberError):
            ember.Lexer("let x = 3 @ 4").tokenize()


class TestSyntaxAndSemantics(unittest.TestCase):
    def test_precedence(self):
        self.assertEqual(run("show 2 + 3 * 4, (2 + 3) * 4, -2 * 3, 10 - 4 - 3"), ["14 20 -6 3"])

    def test_missing_end(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("if true then\n show 1\n")
        self.assertEqual(ctx.exception.kind, "SyntaxError")

    def test_if_elif_else(self):
        src = "func grade(s)\n if s >= 90 then\n return \"A\"\n elif s >= 80 then\n return \"B\"\n else\n return \"C\"\n end\nend\nshow grade(95), grade(85), grade(10)"
        self.assertEqual(run(src), ["A B C"])

    def test_loops(self):
        self.assertEqual(run("let t = 0\nfor i in 1 to 4 do\n t = t + i\nend\nshow t"), ["10"])
        self.assertEqual(run("let i = 0\nwhile true do\n i = i + 1\n if i == 3 then\n break\n end\nend\nshow i"), ["3"])

    def test_integer_and_float_division(self):
        self.assertEqual(run("show 7 / 2, -7 / 2, 7.0 / 2, 7 % 3"), ["3 -3 3.5 1"])

    def test_short_circuit(self):
        self.assertEqual(run("show false and 1 / 0, true or 1 / 0"), ["false true"])


class TestScopeAndFunctions(unittest.TestCase):
    def test_block_scope(self):
        self.assertEqual(run('let x = 1\nif true then\n let x = 2\n show x\nend\nshow x'), ["2", "1"])

    def test_undeclared_assignment(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("y = 5")
        self.assertEqual(ctx.exception.kind, "NameError")

    def test_redeclaration(self):
        with self.assertRaises(ember.EmberError):
            run("let a = 1\nlet a = 2")

    def test_recursion_and_closures(self):
        src = ("func fib(n)\n if n < 2 then\n return n\n end\n return fib(n-1) + fib(n-2)\nend\n"
               "func adder(k)\n func add(x)\n return x + k\n end\n return add\nend\n"
               "let add10 = adder(10)\nshow fib(10), add10(5)")
        self.assertEqual(run(src), ["55 15"])

    def test_wrong_arity(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("func f(a, b)\n return a\nend\nf(1)")
        self.assertEqual(ctx.exception.kind, "TypeError")

    def test_stack_overflow(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("func f(n)\n return f(n + 1)\nend\nf(0)")
        self.assertEqual(ctx.exception.kind, "StackOverflow")


class TestTypesAndLibrary(unittest.TestCase):
    def test_types(self):
        self.assertEqual(run("show type(1), type(1.5), type(\"s\"), type(true), type(nil), type([1])"),
                         ["int float string bool nil list"])

    def test_type_error(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run('show "a" * 3')
        self.assertEqual(ctx.exception.kind, "TypeError")

    def test_builtins(self):
        self.assertEqual(run('let l = [3, 1]\npush(l, 2)\nshow len(l), max(3, 9), sqrt(16), int("7") + 1, l[2]'),
                         ["3 9 4.0 8 2"])

    def test_throw(self):
        self.assertEqual(run('try\n throw "bad input"\ncatch e\n show e\nend'), ["UserError: bad input"])

    def test_index_error(self):
        with self.assertRaises(ember.EmberError) as ctx:
            run("let l = [1]\nshow l[5]")
        self.assertEqual(ctx.exception.kind, "IndexError")


class TestCustomKeywords(unittest.TestCase):
    """The website regenerates KEYWORDS; make sure renamed keywords work."""

    def test_renamed_keywords(self):
        saved = dict(ember.KEYWORDS)
        try:
            ember.KEYWORDS.update({"let": "create", "show": "display"})
            self.assertEqual(run("create a = 20\ncreate b = 5\ndisplay a / b"), ["4"])
        finally:
            ember.KEYWORDS.clear()
            ember.KEYWORDS.update(saved)


if __name__ == "__main__":
    unittest.main()
