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
    factors = {int(prime): exponent for prime, exponent in info["factors"].items()}

    x, known = 0, 1  # what we know so far: the secret and x agree modulo `known`
    for prime, exponent in factors.items():
        # g raised to order / prime has only `prime` different powers, so a search is short.
        small_g = pow(g, order // prime, p)

        # Write the secret modulo prime^exponent in base `prime`. Find its digits one by one,
        # starting with the lowest.
        part, weight = 0, 1
        for _ in range(exponent):
            rest = h * pow(g, -part, p) % p  # take away the digits we already know
            small_h = pow(rest, order // (weight * prime), p)  # keep only the next digit
            part += weight * small_log(small_g, small_h, prime, p)
            weight *= prime

        # Chinese remainder theorem: change x so that it also fits this new part.
        step = (part - x) * pow(known, -1, weight) % weight
        x += known * step
        known *= weight

    return x.to_bytes(16, "big")
