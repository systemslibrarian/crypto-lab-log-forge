def small_log(base: int, target: int, size: int, p: int) -> int:
    """Find d with base^d = target by trying d = 0, 1, 2, ... up to size - 1."""
    value = 1
    for d in range(size):
        if value == target:
            return d
        value = value * base % p
    return 0  # no value matched


def recover(oracle) -> bytes:
    info = oracle.info()
    p, g, h = int(info["p"]), int(info["g"]), int(info["h"])
    order = int(info["order"])

    # One prime factor has 237 bits, and no search can cover that. Use only the small ones.
    small_primes = [int(prime) for prime in info["factors"] if int(prime) < 20_000]

    r, known = 0, 1  # what we know so far: the secret and r agree modulo `known`
    for prime in small_primes:
        # Raising to order / prime removes everything from x except its remainder modulo `prime`.
        small_g = pow(g, order // prime, p)
        small_h = pow(h, order // prime, p)
        digit = small_log(small_g, small_h, prime, p)

        # Chinese remainder theorem: change r so that it also fits this new remainder.
        step = (digit - r) * pow(known, -1, prime) % prime
        r += known * step
        known *= prime

    return r.to_bytes(16, "big")
