# Log Forge

Discrete logarithms · generic algorithms · Pohlig–Hellman · index calculus

## What It Is

A browser-only laboratory that actually recovers discrete logarithms in finite fields, their prime-order subgroups, and a verified toy elliptic curve. It also shows how a validated static-DH oracle can surrender its long-lived exponent through Cheon’s attack. Every displayed exponent is checked with independent arithmetic before display. It is a teaching demo, not production cryptography. In the Challenge, students write their own Pohlig–Hellman attack in Python, inside the page, and measure how often it works.

Built to the [Crypto Lab master template](https://github.com/systemslibrarian/crypto-lab/blob/main/audits/_MASTER-TEMPLATE.md). The original brief is included; scope corrections below are deliberate. Fleet chrome and accessibility machinery derive from MIT-licensed Crypto Lab work by Paul Clark.

## Exhibits

1. **Solver race:** brute force, BSGS, Pollard rho with Floyd, kangaroo, Pohlig–Hellman and index calculus. Actual generator orders and membership are checked first.
2. **Digit lifting:** prime-power digits, verified projections and CRT; a certified 128-bit smooth-order modulus; safe-prime and ZK Arena partial leaks.
3. **Tables and walks:** recorded baby/giant steps, rho exponent-pair collisions and measured tail/cycle lengths, and tame/wild kangaroo jumps. Step controls expose the actual records. Long traces are sampled.
4. **Index calculus:** smooth relations, full-rank linear algebra modulo q, Euler parity modulo 2, and CRT. Keep one precomputation and solve several targets. A fixed p=101 trace checks all four non-field division candidates.
5. **Weak group forge:** fresh targets with smooth order, short exponents, a small field, or a prime-order toy curve. Every solver gets the same calibrated budgets, and every outcome is shown.
6. **Cost and key lengths:** separate field/order axes, formula lines, discrete measured points, NIST's classical-strength table, and the historical Logjam results.
7. **Static DH oracle:** Cheon’s q−1 attack recovers a static Diffie–Hellman key from d validated oracle answers, then recomputes query-budget divisors for three real group orders.
8. **Challenge:** write a Python program that recovers a secret exponent, and run it against 10 to 20 fresh games. It is the last tab.

## Challenge: recover a secret exponent

Every game draws a new secret exponent x and shows h = g^x mod p. The student's program calls `oracle.info()` and receives `p`, `g`, `h`, the `order` of g and the prime `factors` of that order. It returns one number as exactly 16 bytes, most significant byte first. There are two exercises, on the two groups that Exhibit 2 also offers:

| Exercise | Order of g | A game is won when |
| --- | --- | --- |
| Recover all of x when the order is smooth | 2^89 · 3^23 · 5, for a 128-bit p | the number is smaller than the order, and g raised to it is h |
| Recover a part of x when one prime factor is large | 2 · 3 · 7 · 13441 · (a prime of 237 bits), for a 256-bit p | the number is smaller than 564522 and is the remainder of x after division by 564522 |

The lab's own independent verifier judges both. After a game, the page says for which prime powers of the order the number was right.

Predicted results, from the theory:

- The worked solutions win every game. They try at most 252 values in the first group and 13453 in the second.
- The starters return 0. They win with probability 1/order (about 3.4 · 10^-39) in the first exercise and 1/564522 in the second.
- A search of the whole group from x = 0, 1, 2, … has no better chance in practice. The first group has about 2^128 exponents, and a program is stopped after 4 seconds.
- In the second group the attack finds about 19 of the 256 bits of x. This does not make that group safe: a 256-bit p is too small for real use.

The page does not count group operations here, because p is public and the program does its own arithmetic. The time limit takes the place of the Solver race's operation cap. The unit tests do apply that cap: with 100,000 group operations, the lab's Pohlig–Hellman wins fresh games and its brute force stops without an answer.

The panel offers the same games as a download, `log-forge-python-kit.zip`, built from [`python/`](python/). It needs Python 3.10 or newer and nothing else.

## When to Use It

Teach why field size, order factorization, group representation and exponent range all matter. Prime order removes a smoothness advantage; it does not make a tiny field safe. Generic algorithms run unchanged over the curve and field group interfaces.

## Live Demo

[Log Forge](https://systemslibrarian.github.io/crypto-lab-log-forge/). Pages publication follows unit, browser claims, accessibility and concrete mutation gates.

## What Can Go Wrong

- Generic BSGS/rho search the square root of the **order being searched**. The largest-prime-factor statement applies after Pohlig–Hellman decomposition; it is not a universal cost for an unsplit solver.
- A 128-bit modulus with smooth order can give up its exponent. The fixture carries a Lucas certificate using the complete factorization of p−1.
- Rho restarts on degenerate congruences. Non-invertible coefficients are gcd-reduced, and candidate exponents are checked.
- A partial CRT result is a congruence, not a full logarithm. Large digits are explicitly skipped.
- General index calculus is restricted to safe-prime fixtures below 2^64. Rank deficiency never yields an arbitrary answer. Subgroup logs lift through a full generator, then divide by the cofactor.
- A fair toy race can have several winners, including brute force on a tiny prime-order curve. The brief's exclusive-winner rule is replaced with disclosed equal budgets and actual outcomes; caps are not tuned to manufacture a result.
- Failed or capped attacks establish no security claim. Stopped runs do not report an invented memory count: it is marked “not captured.” Successful memory counts are group/table records, excluding traces and arithmetic temporaries.
- The static-DH exhibit implements only Cheon’s q−1 construction. It shows q+1 divisors but never attacks them. Its square-root speed-ups count search steps; each Cheon step is an exponentiation, so the group-operation saving is smaller.
- BigInt is variable-time. Browser measurements are not attack-cost forecasts. Input changes retire results; cancellation terminates a fresh worker. A bounded main-thread fallback is explicitly disclosed if workers cannot be created.

## Real-World Usage

Discrete-log assumptions support DH and many signatures/proofs. Classical generic attacks motivate large prime subgroup orders; finite-field index calculus requires much larger fields. A static key holder that returns raw v^α values adds a separate oracle-query attack surface. NFS is a formula here, not implemented. The 2015 Logjam measurements are attributed to the authors' infrastructure and vulnerable servers at that time.

Primary references: Katz–Lindell third edition Chapter 10; [HAC §3.6](https://cacr.uwaterloo.ca/hac/about/chap3.pdf); [Pollard 1978](https://doi.org/10.1090/S0025-5718-1978-0491431-9); [Pohlig–Hellman 1978](https://doi.org/10.1109/TIT.1978.1055817); [Shoup 1997](https://www.shoup.net/papers/dlbounds1.pdf); [Logjam](https://weakdh.org/imperfect-forward-secrecy-ccs15.pdf); [NIST SP 800-57 Part 1 Rev 5 Table 2](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf); [Boneh–Shoup v0.6 §16.1.4 and Exercise 16.3](https://toc.cryptobook.us/); [Cheon, EUROCRYPT 2006](https://iacr.org/archive/eurocrypt2006/40040001/40040001.pdf); and [RFC 9497 §7.2.3](https://www.rfc-editor.org/rfc/rfc9497#section-7.2.3). The NIST ECC ranges are preserved rather than presented as exact equalities.

**Research note.** [Liu, Zhang and Ren, ePrint 2026/3020](https://opencryptology.org/2026/3020) (23 November 2026, preprint) report a deterministic classical algorithm with subexponential asymptotic running time for prime-field multiplicative groups and elliptic curves of prime order over prime fields. The result depends on an earlier Boolean tensor contraction construction. **That bound has since been corrected.** [Saroha, ePrint 2026/3145](https://eprint.iacr.org/2026/3145) reports that at the stated parameters the algorithm is slower than exhaustive search below 2^2^2^524279, and supplies a parameter fix. Read 2026/3020 as superseded on its own numbers, not as a standing subexponential result.

Three further preprints followed in December 2026, from Kaiyi Zhang (Tsinghua), on the Hexagon repository: [2612.01628v2](https://hexagonmath.org/2612.01628v2), finite fields in L_q[1/2, 2√6]; [2612.02475v1](https://hexagonmath.org/2612.02475v1), deterministic polynomial time Õ(n¹⁴) for the field with 2ⁿ elements; [2612.02490v1](https://hexagonmath.org/2612.02490v1), elliptic curves in L_q[1/2, √12]. Each states that it is primarily AI-generated, with OpenAI Codex contributing substantially, and that no part had been both checked and understood by a human at the time of the version. None is peer reviewed.

Two distinctions matter more than the bounds. *What is machine-checked is not the constant*: the Lean 4 development proves only that some constant c exists with L_q[1/2, c], and the paper states that the explicit √12 has no end-to-end formal verification. *And asymptotic is not practical*: the finite-field solver’s own published table takes 468 seconds on the field of 23 elements against baby-step giant-step at 0.595 microseconds, and its author infers no practical crossover.

The square-root scale still applies to generic algorithms, which do not use the arithmetic inside a group element. The lab runs none of these preprints’ algorithms.

## How to Run Locally

Node 22 or newer:

```sh
npm ci
npm run dev
```

## Build & Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:mutations
npm run test:challenge-mutations
```

`npm test` runs 45 unit tests and the 13 tests of the Python kit. It needs `python3`, version 3.10 or newer. `npm run test:e2e` runs 30 browser tests.

The unit suite covers the three K–L worked examples, all four generic methods in both representations, membership, Hasse-certified curve order, the 128-bit Lucas certificate, PH's measured operation advantage on a prime-power subgroup, ZK Arena's 564522-modulus partial leak, rank deficiency, every collected relation, Euler parity, subgroup lifting, independent verifier isolation, worker decimal serialization, the static-DH fixture and oracle boundary, Cheon recovery for every offered d, and exact multiply-back checks and twelve-base Miller–Rabin probable-prime checks of the listed real-group factors. No coverage percentage is claimed.

The browser claims independently exponentiate displayed answers, check CRT residues, rederive index relations, verify the oracle chain and recovered key, recompute real-group factors/divisors, verify negative claims, inspect trace controls and assert stale-result retirement. Fourteen concrete mutations must build, move bundle bytes, fail a previously passing named claim, restore exactly and pass again.

The Challenge has its own checks. Its expected values were computed with PARI/GP, which also recovered every answer again from h alone, and both the page and the kit must reproduce them. The browser tests play both exercises with the starter, the worked solution and a control that searches the whole group from 0 and stops after 100,000 values. `npm run test:challenge-mutations` makes 37 deliberate mistakes in the game, one at a time, and requires the named test to fail. The result is in `mutation-evidence-challenge.json`.

Accessibility drives the production build at 1280/320 pixels through success, refusal, intermediate trace and disclosure states, and through a finished and a stopped Challenge, using unchanged fleet contrast and non-text oracles.

Browser verification runs in CI when supported local browser control is unavailable. Pages and grouped Dependabot auto-merge are gated on the full suite. PR checks, manual dispatch, per-ref concurrency and post-merge deployment dispatch are included.

## Performance

Each original race calibrates primitive group-operation throughput in the executing browser, then applies the same 2,000–100,000-operation and 3-second caps to every method. The static-DH race measures Cheon first and applies one disclosed, larger cap to Cheon, generic BSGS, and rho. Exponentiation expands into counted operations; inversions count once and are separately reported. Oracle queries and server work are reported separately from attacker work. Index linear-algebra scalar operations are separate. A method can refuse a table or interval before allocating unbounded memory. Independent verification is outside attack counts.

Real-size groups appear only in formulas and the key-length table. The inspectable smooth-order and partial-leak fixtures demonstrate weaknesses; they are not production parameters. Elementary index-calculus asymptotics omit the unspecified constant and are not numerical predictions.

The Crypto Lab catalog integration records this lab’s concept, level, source evidence and fleet automation. Playwright port 4227 is unique across all 223 registered configurations; strictPort is enforced and existing servers are never reused.

### Static-DH correction

A failed first Cheon search reports only the table it actually built. Out-of-range
oracle inputs still count as queries and validation checks, but do not charge a
membership exponentiation that was skipped. The page now distinguishes its fixed
raw-answer oracle from TLS: RFC 9846 §§7.1 and 7.4 feed the DH secret into HKDF;
key reuse alone does not expose this oracle. RFC 9497 §7.2.3 supplies the OPRF
connection. Mutation replay requires the owning assertion in a structured report;
crashes, skipped tests, and setup failures cannot count as kills.

Cancellation in degraded mode is checked before computation starts and on every
progress update or error, so a retired run cannot replace a newer result.

**Standards reviewed 15 November 2026:** RFC 8446 (TLS 1.3) was obsoleted by
[RFC 9846](https://www.rfc-editor.org/info/rfc9846) in July 2026. The key-schedule citation
above and on the page now points to RFC 9846 §7.1 (Key Schedule) and §7.4 (Asymmetric Shared
Secret Calculation, formerly "(EC)DHE Shared Secret Calculation"), which keep RFC 8446's
section numbers.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Pollard rho and kangaroo methods.** John M. Pollard. Monte Carlo Methods for Index Computation (mod p). Mathematics of Computation 32(143):918–924, 1978. [doi:10.1090/s0025-5718-1978-0491431-9](https://doi.org/10.1090/s0025-5718-1978-0491431-9). Introduces a method that needs no stored table and about √p operations, and a kangaroo method for a logarithm known to lie in an interval of width w, in about √w operations: the rho and kangaroo walks of Exhibits 1 and 3, and the method that the short-exponent preset of Exhibit 5 expects.
- **Pohlig–Hellman attack on smooth group orders.** Stephen C. Pohlig, Martin E. Hellman. An Improved Algorithm for Computing Logarithms over GF(p) and Its Cryptographic Significance. IEEE Transactions on Information Theory 24(1):106–110, 1978. [doi:10.1109/tit.1978.1055817](https://doi.org/10.1109/tit.1978.1055817). Computes logarithms in GF(p) in about log² p operations when p − 1 has only small prime factors, and concludes that such primes must be avoided: the digit lifting of Exhibit 2, the smooth-order preset of Exhibit 5 and both exercises of the Challenge.
- **Square-root lower bound for generic algorithms.** Victor Shoup. Lower Bounds for Discrete Logarithms and Related Problems. Advances in Cryptology – EUROCRYPT ’97, pp. 256–266, 1997. [doi:10.1007/3-540-69053-0_18](https://doi.org/10.1007/3-540-69053-0_18). Gives lower bounds for generic discrete-log algorithms, which use the group operations but not the arithmetic inside an element: the square-root scale that Exhibit 6 draws for baby-step giant-step, rho and kangaroo once Pohlig–Hellman has split the order.
- **Number field sieve for discrete logarithms in GF(p).** Daniel M. Gordon. Discrete Logarithms in GF(p) Using the Number Field Sieve. SIAM Journal on Discrete Mathematics 6(1):124–138, 1993. [doi:10.1137/0406010](https://doi.org/10.1137/0406010). Solves discrete logarithms in GF(p) with a number field sieve in heuristic time L_p[1/3; 3^(2/3)], the subexponential family whose smaller constant (64/9)^(1/3) Exhibit 6 draws as a formula only; it is why the key-length table there asks for a field p far larger than the subgroup order q.
- **Logjam: number field sieve against a shared 512-bit group.** David Adrian, Karthikeyan Bhargavan, Zakir Durumeric, Pierrick Gaudry, Matthew Green, J. Alex Halderman, Nadia Heninger, Drew Springall, Emmanuel Thomé, Luke Valenta, Benjamin VanderSloot, Eric Wustrow, Santiago Zanella-Béguelin, Paul Zimmermann. Imperfect Forward Secrecy: How Diffie-Hellman Fails in Practice. ACM Conference on Computer and Communications Security (CCS), pp. 5–17, 2015. [doi:10.1145/2810103.2813707](https://doi.org/10.1145/2810103.2813707). Downgrades TLS to export-grade Diffie–Hellman and runs the number field sieve, so that after a week-long precomputation for one 512-bit group each logarithm takes about a minute, with 82% of vulnerable servers using that single group: the historical stakes card of Exhibit 6.
- **Cheon’s attack on the strong Diffie–Hellman problem.** Jung Hee Cheon. Security Analysis of the Strong Diffie-Hellman Problem. Advances in Cryptology – EUROCRYPT 2006, pp. 1–11, 2006. [doi:10.1007/11761679_1](https://doi.org/10.1007/11761679_1). The analysis behind Exhibit 7, which runs its q − 1 method: a static Diffie–Hellman key holder that returns raw answers gives up its exponent from d validated answers when d divides q − 1, with tables of about √((q − 1)/d) + √d entries.
- **HKDF component.** Hugo Krawczyk, Pasi Eronen. HMAC-based Extract-and-Expand Key Derivation Function (HKDF). RFC 5869, 2010. [doi:10.17487/RFC5869](https://doi.org/10.17487/RFC5869). The extract-and-expand key-derivation specification.
- **TLS 1.3 application context.** E. Rescorla. The Transport Layer Security (TLS) Protocol Version 1.3. RFC 9846, RFC Editor, 2026. [doi:10.17487/RFC9846](https://doi.org/10.17487/RFC9846). The TLS 1.3 protocol specification cited as application context.

<!-- END GENERATED FURTHER READING -->

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Factor Forge](https://systemslibrarian.github.io/crypto-lab-factor-forge/)
- [ZK Arena](https://systemslibrarian.github.io/crypto-lab-zk-arena/)
- [ElGamal Plain](https://systemslibrarian.github.io/crypto-lab-elgamal-plain/)
- [DH MITM](https://systemslibrarian.github.io/crypto-lab-diffie-hellman-mitm/)
- [Function Key](https://systemslibrarian.github.io/crypto-lab-function-key/)
- [Curve Lens](https://systemslibrarian.github.io/crypto-lab-curve-lens/)

<!-- END GENERATED RELATED DEMOS -->

The overlap review matches the sibling commits pinned in the brief. ZK Arena already implements partial Pohlig–Hellman; its parameters, not its attack code, are reused as a cross-implementation fixture. Existing BSGS attacks remain linked. Log Forge adds digit lifting, a generic cross-representation comparison and real index-calculus precomputation.

The page and these two lists share `src/reading.json` and `src/related.json`. Run `npm run reading:write` in the application directory after editing either; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
