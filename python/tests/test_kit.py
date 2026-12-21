"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "exponent-recovery.json").read_text(encoding="utf-8"))
FILES = {"smooth-order": "smooth_order.py", "partial-leak": "partial_leak.py"}
WON = {"smooth-order": "Secret exponent recovered", "partial-leak": "Small part of the exponent recovered"}
WRONG = {"smooth-order": "g raised to your x is not h", "partial-leak": "This is not x mod 564522"}
TOO_LARGE = "Right remainder, but the number is too large"

BOOK = FIXTURE["textbook"]
BOOK_GROUP = oracle.Group(int(BOOK["p"]), int(BOOK["g"]), {int(prime): e for prime, e in BOOK["factors"].items()})


def targets(exercise):
    return [line for line in FIXTURE["targets"] if line["exercise"] == exercise]


def pi_secret(exercise):
    """The x of the first fixture line for this exercise. It is made of the digits of pi."""
    return int(targets(exercise)[0]["x"])


def solution(exercise, *changes):
    """The worked solution, with some of its text replaced. Each replacement must change something."""
    source = (ROOT / "solutions" / FILES[exercise]).read_text(encoding="utf-8")
    for before, after in changes:
        assert source.count(before) == 1, before
        source = source.replace(before, after)
    namespace = {}
    exec(compile(source, FILES[exercise], "exec"), namespace)
    return namespace["recover"]


def control(exercise):
    """The solution without its idea: it leaves the order in one piece and tries 100,000 values."""
    loop = {"smooth-order": ("in factors.items():", "in [(order, 1)]:"), "partial-leak": ("in small_primes:", "in [order]:")}
    return solution(exercise, loop[exercise], ("in range(size):", "in range(100_000):"))


def as_bytes(number):
    return number.to_bytes(oracle.ANSWER_BYTES, "big")


class FixtureTests(unittest.TestCase):
    def test_the_two_groups_are_the_ones_pari_checked(self):
        for exercise, expected in FIXTURE["groups"].items():
            group = oracle.GROUPS[exercise]
            self.assertEqual((str(group.p), str(group.g)), (expected["p"], expected["g"]))
            self.assertEqual({str(prime): e for prime, e in group.factors.items()}, expected["factors"])
            self.assertEqual(str(oracle.order_of(group)), expected["order"])
            self.assertEqual(str(oracle.wanted_modulus(group)), expected["modulus"])

    def test_every_pari_target_is_reproduced_and_solved(self):
        for line in FIXTURE["targets"]:
            exercise, x = line["exercise"], int(line["x"])
            public = {name: FIXTURE["groups"][exercise][name] for name in ("p", "g", "order", "factors")}
            self.assertEqual(oracle.Game(exercise, x=x).info(), {**public, "h": line["h"]})
            self.assertTrue(oracle.Game(exercise, x=x).finish(bytes.fromhex(line["answer_hex"])).won)
            game = oracle.Game(exercise, x=x)
            self.assertEqual(solution(exercise)(game).hex(), line["answer_hex"], line)

    def test_the_textbook_example_is_solved(self):
        game = oracle.Game("smooth-order", BOOK_GROUP, int(BOOK["x"]))
        answer = solution("smooth-order")(game)
        self.assertEqual((game.info()["h"], answer.hex()), ("26", BOOK["answer_hex"]))
        self.assertEqual(game.finish(answer).title, "Secret exponent recovered")


class GameTests(unittest.TestCase):
    def test_the_right_remainder_and_the_range_matter_each_on_its_own(self):
        for exercise in oracle.EXERCISES:
            group = oracle.GROUPS[exercise]
            modulus = oracle.wanted_modulus(group)
            x = pi_secret(exercise)
            answer = x % modulus

            def title(number, secret=x):
                return oracle.Game(exercise, x=secret).finish(as_bytes(number)).title

            self.assertEqual(title(answer), WON[exercise])
            self.assertEqual(title(answer + modulus), TOO_LARGE)
            self.assertEqual(title(answer + 1), WRONG[exercise])
            self.assertEqual(title(answer + modulus + 1), WRONG[exercise])
            for prime in oracle.small_factors(group):  # one wrong digit, the highest one for this prime
                self.assertEqual(title((answer + modulus // prime) % modulus), WRONG[exercise])
            self.assertEqual(title(modulus - 1, modulus - 1), WON[exercise])
            self.assertEqual(title(modulus, 0), TOO_LARGE)

    def test_a_wrong_answer_says_which_parts_are_right(self):
        def detail(exercise, change):
            answer = pi_secret(exercise) % oracle.wanted_modulus(oracle.GROUPS[exercise])
            return oracle.Game(exercise, x=pi_secret(exercise)).finish(as_bytes(answer + change)).detail

        self.assertEqual(detail("smooth-order", 5), "right modulo 5, but wrong modulo 2^89 and 3^23")
        self.assertEqual(detail("smooth-order", 1), "wrong modulo 2^89, 3^23 and 5")
        self.assertEqual(detail("partial-leak", 42), "right modulo 2, 3 and 7, but wrong modulo 13441")
        # Only the highest of the 89 binary digits is wrong here.
        highest = oracle.order_of(oracle.GROUPS["smooth-order"]) // 2
        self.assertEqual(detail("smooth-order", highest), "right modulo 3^23 and 5, but wrong modulo 2^89")

    def test_a_win_and_a_number_that_is_too_large_are_explained(self):
        def detail(exercise, change):
            answer = pi_secret(exercise) % oracle.wanted_modulus(oracle.GROUPS[exercise])
            return oracle.Game(exercise, x=pi_secret(exercise)).finish(as_bytes(answer + change)).detail

        self.assertEqual(detail("smooth-order", 0), "the largest prime factor of the order is 5")
        order = oracle.order_of(oracle.GROUPS["smooth-order"])
        self.assertEqual(detail("smooth-order", order), "it must be smaller than the order")
        self.assertEqual(detail("partial-leak", 564522), "it must be smaller than 564522")

    def test_the_second_group_never_gives_up_the_whole_exponent(self):
        x = pi_secret("partial-leak")
        result = oracle.Game("partial-leak", x=x).finish(as_bytes(x % 564522))
        self.assertIn("about 19 of the 256 bits of x", result.detail)
        self.assertIn("a prime factor of 237 bits and was not found", result.detail)
        small = oracle.Game("partial-leak", x=564521).finish(as_bytes(564521))
        self.assertIn("all of x was found", small.detail)

    def test_info_gives_public_values_only_and_every_game_draws_a_new_exponent(self):
        for exercise in oracle.EXERCISES:
            group = oracle.GROUPS[exercise]
            self.assertEqual(set(oracle.create_game(exercise).info()), {"p", "g", "h", "order", "factors"})
            self.assertEqual(len({oracle.create_game(exercise).info()["h"] for _ in range(20)}), 20)
            with mock.patch.object(oracle.secrets, "randbelow", return_value=5) as draw:
                game = oracle.create_game(exercise)
            draw.assert_called_once_with(oracle.order_of(group))
            self.assertEqual(game.info()["h"], str(group.g**5 % group.p))

    def test_wrong_answers_and_extra_calls_stop_the_game(self):
        for wrong in (None, 7, "7", [0] * 16, (b"0" * 16,)):
            with self.assertRaisesRegex(TypeError, "to_bytes"):
                oracle.Game("smooth-order", x=5).finish(wrong)
        for length in (0, 15, 17):
            with self.assertRaisesRegex(ValueError, "exactly 16 bytes"):
                oracle.Game("smooth-order", x=5).finish(bytes(length))
        # The page takes every kind of bytes object, so the kit does too.
        for kind in (bytes, bytearray, memoryview):
            self.assertTrue(oracle.Game("smooth-order", x=5).finish(kind(as_bytes(5))).won)
        with self.assertRaises(ValueError):
            oracle.create_game("no-such-exercise")
        for argument in ("h", 0, False, b"", {}):
            with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
                oracle.create_game("smooth-order").info(argument)
        for empty in ((), (None,), ([],), ((),)):  # the page reads all of these as no argument
            self.assertEqual(oracle.Game("smooth-order", x=5).info(*empty)["h"], str(14**5))
        # The call limit comes first, and then the argument, as on the page.
        for ninth_call in ((), ("h",)):
            game = oracle.create_game("smooth-order")
            for _ in range(oracle.INFO_LIMIT):
                game.info()
            with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
                game.info(*ninth_call)


class ProgramTests(unittest.TestCase):
    def test_solutions_win_fresh_games_and_controls_do_not(self):
        for exercise in FILES:
            for _ in range(10):
                self.assertEqual(run_game.play(solution(exercise), exercise).title, WON[exercise])
            # The control answers 0. In the second exercise that is right by chance once in 564,522 games.
            for _ in range(2):
                self.assertEqual(run_game.play(control(exercise), exercise).title, WRONG[exercise])

    def test_the_first_broken_rule_ends_the_game_even_when_the_program_catches_it(self):
        def catches(broken_call):
            def recover(game):
                answer = solution("smooth-order")(game)
                try:
                    broken_call(game)
                except Exception:
                    pass
                return answer  # the right number, but the game has already ended

            return recover

        self.assertTrue(run_game.play(catches(lambda game: game.info()), "smooth-order").won)
        with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
            run_game.play(catches(lambda game: game.info("h")), "smooth-order")
        with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
            run_game.play(catches(lambda game: [game.info() for _ in range(8)]), "smooth-order")

    def test_a_program_reaches_info_and_nothing_else(self):
        for name in ("finish", "_h", "_group", "_calls"):
            with self.assertRaisesRegex(AttributeError, "This game offers: info"):
                run_game.play(lambda game: getattr(game, name), "smooth-order")

    def test_the_command_line_picks_the_exercise_and_counts(self):
        for folder, name, line in (
            ("solutions", "smooth_order.py", "smooth-order: 2/2 wins"),
            ("solutions", "partial_leak.py", "partial-leak: 2/2 wins"),
            ("starters", "smooth_order.py", "smooth-order: 0/2 wins"),
            ("starters", "partial_leak.py", "partial-leak: 0/2 wins"),
        ):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / folder / name), "--trials", "2"]
            done = subprocess.run(command, capture_output=True, text=True, check=True)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
