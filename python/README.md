# Log Forge Python kit

This kit plays the same games as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-log-forge/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/smooth_order.py` and read it. It already reads the public values for you.
2. Run it. It returns 0, so it wins no games yet.

   ```sh
   python3 run_game.py starters/smooth_order.py
   ```

3. Change the program until it wins. Then do the same with `starters/partial_leak.py`.

On Windows, type `py` instead of `python3`.

## The two exercises

Every game draws a new secret exponent x and computes h = g^x mod p. Your program receives `p`, `g`,
`h`, the `order` of g and the prime `factors` of that order from `oracle.info()`.

| File | Name on the page | Order of g | It must return |
| --- | --- | --- | --- |
| `smooth_order.py` | Recover all of x when the order is smooth | 2^89 · 3^23 · 5, small primes only | x |
| `partial_leak.py` | Recover a part of x when one prime factor is large | 2 · 3 · 7 · 13441 · (a prime of 237 bits) | x mod 564522, the remainder of x after division by 2 · 3 · 7 · 13441 |

Return your number as exactly 16 bytes, with the most significant byte first:
`x.to_bytes(16, "big")`. You win the first exercise when x is smaller than the order and g^x = h mod p.
You win the second when your number is smaller than 564522 and is the remainder of x after division
by 564522. You may call `oracle.info()` up to 8 times per game, and you return one answer.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the oracle.
The secret values stay in the other process. Your program may use 4 seconds for each game. An error, a
broken rule or more time than that ends the whole run, and the stopped game is not a win and not a loss.

## What is in the kit

- `starters/`: programs for you to finish.
- `solutions/`: one worked answer for each exercise. Try it yourself first.
- `oracle.py`: the two groups and the rules of the game.
- `run_game.py`: plays the games and counts the wins.
- `labkit/separate_process.py`: runs your program in its own process.
- `labkit/`: small helper functions. You do not need to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

Both groups are toys for this lab. A p of 128 or 256 bits is far too small for real use, even when the
order has a large prime factor.
