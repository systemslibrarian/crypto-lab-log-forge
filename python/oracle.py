"""The Log Forge game: a secret exponent x, hidden in h = g^x mod p.

Every game draws a new x in one of two toy groups and gives you the public values. In the first
group your job is to recover x. In the second group your job is to recover the small part of x
that leaks.

This file is a separate Python version of the game on the page. It uses only the Python standard
library. It checks an answer by raising g to it, so it never has to solve a logarithm.
"""

import math
import secrets
from collections import namedtuple

EXERCISES = ("smooth-order", "partial-leak")
INFO_LIMIT = 8
ANSWER_BYTES = 16
LARGEST_SMALL_PRIME = 20_000

# The numbers from 1 to p - 1, multiplied modulo p. `factors` maps each prime factor of the
# order of g to its exponent. In both groups the order of g is p - 1.
Group = namedtuple("Group", "p g factors")
Result = namedtuple("Result", "won title detail")

GROUPS = {
    "smooth-order": Group(291359026238867401266316678014299013121, 14, {2: 89, 3: 23, 5: 1}),
    "partial-leak": Group(
        2**256 - 2**32 - 977,
        5,
        {2: 1, 3: 1, 7: 1, 13441: 1, 205115282021455665897114700593932402728804164701536103180137503955397371: 1},
    ),
}


def order_of(group):
    """The order of g: g^order = 1, and no smaller power of g is 1."""
    return math.prod(prime**exponent for prime, exponent in group.factors.items())


def small_factors(group):
    return {prime: exponent for prime, exponent in group.factors.items() if prime <= LARGEST_SMALL_PRIME}


def wanted_modulus(group):
    """The answer is x modulo this number: the product of the small prime powers of the order."""
    return math.prod(prime**exponent for prime, exponent in small_factors(group).items())


def agrees(answer, group, h, modulus):
    """Do the answer and x leave the same remainder after division by `modulus`?"""
    power = order_of(group) // modulus
    return pow(pow(group.g, power, group.p), answer % modulus, group.p) == pow(h, power, group.p)


def in_words(names):
    return " and ".join([", ".join(names[:-1]), names[-1]]) if len(names) > 1 else "".join(names)


def judge(answer, group, h):
    """Check one answer and name the first thing that went wrong."""
    order, modulus = order_of(group), wanted_modulus(group)
    asks_for_all_of_x = modulus == order
    if not agrees(answer, group, h, modulus):
        parts = {True: [], False: []}
        for prime, exponent in small_factors(group).items():
            name = str(prime) if exponent == 1 else f"{prime}^{exponent}"
            parts[agrees(answer, group, h, prime**exponent)].append(name)
        title = "g raised to your x is not h" if asks_for_all_of_x else f"This is not x mod {modulus}"
        right = f"right modulo {in_words(parts[True])}, but " if parts[True] else ""
        return Result(False, title, f"{right}wrong modulo {in_words(parts[False])}")
    if answer >= modulus:
        limit = "the order" if asks_for_all_of_x else modulus
        return Result(False, "Right remainder, but the number is too large", f"it must be smaller than {limit}")
    largest = max(group.factors)
    if asks_for_all_of_x:
        return Result(True, "Secret exponent recovered", f"the largest prime factor of the order is {largest}")
    found = "all of x was found" if pow(group.g, answer, group.p) == h else (
        f"the rest of x belongs to a prime factor of {largest.bit_length()} bits and was not found")
    return Result(
        True,
        "Small part of the exponent recovered",
        f"about {math.log2(modulus):.0f} of the {order.bit_length()} bits of x; {found}",
    )


class Game:
    """One fresh game. In your program, `oracle.info()` calls the method `info` of this object."""

    def __init__(self, exercise, group=None, x=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        self._group = group or GROUPS[exercise]
        # The game keeps h and forgets x. Only your program can find x again.
        secret = secrets.randbelow(order_of(self._group)) if x is None else x
        self._h = pow(self._group.g, secret, self._group.p)
        self._calls = 0

    def info(self, *arguments):
        """The public values. Large numbers are text, exactly as on the page."""
        self._calls += 1
        if self._calls > INFO_LIMIT:
            raise RuntimeError(f"this game allows at most {INFO_LIMIT} calls to info()")
        if arguments not in ((), (None,), ([],), ((),)):  # an empty argument counts as none, as on the page
            raise TypeError("call oracle.info() with nothing between the parentheses")
        return {
            "p": str(self._group.p),
            "g": str(self._group.g),
            "h": str(self._h),
            "order": str(order_of(self._group)),
            "factors": {str(prime): exponent for prime, exponent in self._group.factors.items()},
        }

    def finish(self, answer):
        advice = f'use x.to_bytes({ANSWER_BYTES}, "big")'
        if not isinstance(answer, (bytes, bytearray, memoryview)):
            raise TypeError(f"recover(oracle) must return your number as bytes: {advice}")
        answer = bytes(answer)
        if len(answer) != ANSWER_BYTES:
            raise ValueError(f"recover(oracle) must return exactly {ANSWER_BYTES} bytes, not {len(answer)}: {advice}")
        return judge(int.from_bytes(answer, "big"), self._group, self._h)


def create_game(exercise):
    return Game(exercise)
