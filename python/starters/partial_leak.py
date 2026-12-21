def recover(oracle) -> bytes:
    info = oracle.info()

    # These numbers are too large for the page to send as numbers, so they arrive as text.
    p, g, h = int(info["p"]), int(info["g"]), int(info["h"])
    order = int(info["order"])
    factors = {int(prime): exponent for prime, exponent in info["factors"].items()}

    print("p     =", p)
    print("g     =", g)
    print("h     =", h)
    print("order =", " * ".join(str(prime) for prime in factors))

    # TODO: find r = x mod 564522, the remainder of the secret x after division by 564522.
    # 564522 is 2 * 3 * 7 * 13441, the product of all prime factors of the order except the largest one.
    # You cannot check a remainder with pow(g, r, p) == h. What can you compare instead?
    # For now r is 0, which is almost never the right remainder.
    r = 0

    # The answer is always 16 bytes, with the most significant byte first.
    return r.to_bytes(16, "big")
