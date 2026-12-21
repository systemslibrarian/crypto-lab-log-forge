def recover(oracle) -> bytes:
    info = oracle.info()

    # These numbers are too large for the page to send as numbers, so they arrive as text.
    p, g, h = int(info["p"]), int(info["g"]), int(info["h"])
    order = int(info["order"])
    factors = {int(prime): exponent for prime, exponent in info["factors"].items()}

    print("p     =", p)
    print("g     =", g)
    print("h     =", h)
    print("order =", order)
    print("      =", " * ".join(f"{prime}^{exponent}" for prime, exponent in factors.items()))

    # TODO: find the secret x, with 0 <= x < order and pow(g, x, p) == h.
    # There are far too many values to try them all.
    # What is special about the prime factors of the order?
    # For now x is 0, and g raised to 0 is 1, which is not h.
    x = 0

    # The answer is always 16 bytes, with the most significant byte first.
    return x.to_bytes(16, "big")
