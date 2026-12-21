import { readFileSync } from 'node:fs';
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';
import { describe, expect, it } from 'vitest';

import { instance } from '../group/instances';
import { crt, pow } from '../nt/modarith';
import { solveOne } from '../worker/tasks';
import {
  ANSWER_BYTES,
  INFO_LIMIT,
  LARGEST_SMALL_PRIME,
  createExponentChallenge,
  drawTarget,
  evaluateAnswer,
  explainAnswer,
  makeTarget,
  type ExponentExercise,
  type Target,
} from './exponent-recovery';

type Info = { p: string; g: string; h: string; order: string; factors: Record<string, number> };

/** Values computed with PARI/GP, which also found every answer again from h alone. */
const fixture = JSON.parse(
  readFileSync(new URL('../../python/fixtures/exponent-recovery.json', import.meta.url), 'utf8'),
) as {
  groups: Record<ExponentExercise, Omit<Info, 'h'> & { modulus: string }>;
  targets: { exercise: ExponentExercise; x: string; h: string; answer: string; answer_hex: string }[];
  textbook: Info & { x: string; answer_hex: string };
};

const EXERCISES: readonly ExponentExercise[] = ['smooth-order', 'partial-leak'];
const LAB_GROUP = { 'smooth-order': 'smooth', 'partial-leak': 'arena' } as const;
/** The largest budget that the lab's Solver race gives to any method. */
const OPERATION_CAP = 100_000;

const fromHex = (hex: string): Uint8Array => Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
const toBytes = (x: bigint): Uint8Array => fromHex(x.toString(16).padStart(2 * ANSWER_BYTES, '0'));
const info = async (game: StudentGame<bigint>): Promise<Info> => await game.oracles.info(null) as unknown as Info;

/** The target of the first fixture line for this exercise: x is made of the digits of pi. */
function piTarget(exercise: ExponentExercise): Target {
  return makeTarget(exercise, BigInt(fixture.targets.find((line) => line.exercise === exercise)!.x));
}

/**
 * Change the answer in one digit: the highest digit for one prime factor of the order.
 * All lower digits and the remainders for all other primes stay right.
 */
const changeHighestDigit = (answer: bigint, prime: bigint, { modulus }: Target): bigint =>
  (answer + modulus / prime) % modulus;

/** Katz and Lindell, Example 10.5: the group of numbers modulo 31, with x = 5. */
function textbookTarget(): Target {
  const { p, g, h, order, factors, x } = fixture.textbook;
  return {
    statement: { kind: 'field', p: BigInt(p), g: BigInt(g), h: BigInt(h), order: BigInt(order) },
    factors: Object.entries(factors).map(([prime, exponent]) => ({ prime: BigInt(prime), exponent })),
    secret: BigInt(x),
    modulus: BigInt(order),
  };
}

describe('Exponent recovery Challenge', () => {
  it('pins the limits, the two groups and the values that info() discloses', async () => {
    expect(INFO_LIMIT).toBe(8);
    expect(ANSWER_BYTES).toBe(16);
    expect(LARGEST_SMALL_PRIME).toBe(20_000n);
    for (const exercise of EXERCISES) {
      const { p, g, order, factors, modulus } = fixture.groups[exercise];
      const { x, h } = fixture.targets.find((line) => line.exercise === exercise)!;
      const target = piTarget(exercise);
      expect(String(target.modulus)).toBe(modulus);
      const given = await info(createExponentChallenge(exercise, { target }));
      expect(given).toEqual({ p, g, h, order, factors });
      expect(JSON.stringify(given)).not.toContain(x);
    }
    expect(fixture.groups['smooth-order'].modulus).toBe(fixture.groups['smooth-order'].order);
    expect(fixture.groups['partial-leak'].modulus).toBe('564522');
  });

  it('reproduces every PARI/GP target and the textbook example', async () => {
    for (const { exercise, x, h, answer, answer_hex } of fixture.targets) {
      const target = makeTarget(exercise, BigInt(x));
      expect(String(target.statement.h)).toBe(h);
      const game = createExponentChallenge(exercise, { target });
      const returned = game.parseResult(fromHex(answer_hex));
      expect(String(returned)).toBe(answer);
      expect((await game.finish(returned)).won, `${exercise} x=${x}`).toBe(true);
    }
    const game = createExponentChallenge('smooth-order', { target: textbookTarget() });
    expect(await info(game)).toMatchObject({ p: '31', g: '3', h: '26', factors: { 2: 1, 3: 1, 5: 1 } });
    expect((await game.finish(game.parseResult(fromHex(fixture.textbook.answer_hex)))).won).toBe(true);
  });

  it('is won by Pohlig–Hellman in fresh games and never by a search of the whole group', async () => {
    for (const exercise of EXERCISES) {
      for (let trial = 0; trial < 3; trial += 1) {
        const game = createExponentChallenge(exercise);
        const group = instance(LAB_GROUP[exercise], (await info(game)).h);
        const attack = solveOne(group, 'pohlig', 0n, 0n, OPERATION_CAP, 20_000);
        expect(attack.status).toBe(exercise === 'smooth-order' ? 'solved' : 'partial');
        const outcome = await game.finish(game.parseResult(toBytes(crt(attack.residues!).x)));
        expect(outcome).toMatchObject({
          won: true,
          title: exercise === 'smooth-order' ? 'Secret exponent recovered' : 'Small part of the exponent recovered',
        });

        // The same number of group operations, spent on x = 0, 1, 2, … in the whole group.
        const control = createExponentChallenge(exercise);
        const search = solveOne(instance(LAB_GROUP[exercise], (await info(control)).h), 'brute', 0n, 0n, OPERATION_CAP, 20_000);
        expect(search).toMatchObject({ status: 'stopped', x: null, operations: OPERATION_CAP });
        expect(await control.finish(control.parseResult(toBytes(0n)))).toMatchObject({ won: false });
      }
    }
  });

  it('draws a new exponent from the whole range for every game', async () => {
    for (const exercise of EXERCISES) {
      const order = BigInt(fixture.groups[exercise].order);
      const targets = Array.from({ length: 40 }, () => drawTarget(exercise));
      expect(new Set(targets.map(({ secret }) => secret)).size).toBe(40);
      for (const { secret, statement: { p, g, h } } of targets) {
        expect(secret >= 0n && secret < order).toBe(true);
        expect(h).toBe(pow(g, secret, p));
      }
      // Each of these fails by accident once in 2^40 runs.
      expect(targets.some(({ secret }) => secret < order / 2n)).toBe(true);
      expect(targets.some(({ secret }) => secret >= order / 2n)).toBe(true);

      const [first, second] = [createExponentChallenge(exercise), createExponentChallenge(exercise)];
      expect((await info(first)).h).not.toBe((await info(second)).h);
      // One game shows the same values every time.
      expect(await info(first)).toEqual(await info(first));
      // The answer from one game does not win the next one.
      const [old, next] = targets;
      expect(evaluateAnswer(old.secret % old.modulus, old).won).toBe(true);
      expect(evaluateAnswer(old.secret % old.modulus, next).won).toBe(false);
    }
  });

  it('needs the right remainder and a number in range, each on its own', () => {
    const conditions = (answer: bigint, target: Target): unknown => {
      const { inRange, rightRemainder, won } = evaluateAnswer(answer, target);
      return { inRange, rightRemainder, won };
    };
    for (const target of [piTarget('smooth-order'), piTarget('partial-leak'), textbookTarget()]) {
      const { secret, modulus } = target;
      const answer = secret % modulus;
      expect(conditions(answer, target)).toEqual({ inRange: true, rightRemainder: true, won: true });
      expect(conditions(answer + modulus, target)).toEqual({ inRange: false, rightRemainder: true, won: false });
      expect(conditions(answer + 1n, target)).toEqual({ inRange: true, rightRemainder: false, won: false });
      expect(conditions(answer + modulus + 1n, target)).toEqual({ inRange: false, rightRemainder: false, won: false });
      // One wrong digit is enough to lose, for every prime factor that the exercise asks about.
      for (const { prime } of target.factors.filter((factor) => modulus % factor.prime === 0n)) {
        expect(conditions(changeHighestDigit(answer, prime, target), target))
          .toEqual({ inRange: true, rightRemainder: false, won: false });
      }
    }
    // The limits of the range: the largest allowed number, and the first one that is too large.
    for (const exercise of EXERCISES) {
      const modulus = BigInt(fixture.groups[exercise].modulus);
      expect(conditions(modulus - 1n, makeTarget(exercise, modulus - 1n))).toEqual({ inRange: true, rightRemainder: true, won: true });
      expect(conditions(modulus, makeTarget(exercise, 0n))).toEqual({ inRange: false, rightRemainder: true, won: false });
    }
  });

  it('checks each prime power on its own and says whether all of x was found', () => {
    const names = { 'smooth-order': ['2^89', '3^23', '5'], 'partial-leak': ['2', '3', '7', '13441'] };
    const primes = { 'smooth-order': [2n, 3n, 5n], 'partial-leak': [2n, 3n, 7n, 13441n] };
    for (const exercise of EXERCISES) {
      const target = piTarget(exercise);
      primes[exercise].forEach((prime, wrong) => {
        const result = evaluateAnswer(changeHighestDigit(target.secret, prime, target), target);
        expect(result.parts).toEqual(names[exercise].map((name, index) => ({ name, right: index !== wrong })));
      });
    }
    const whole = (exercise: ExponentExercise, x: bigint): boolean => {
      const target = makeTarget(exercise, x);
      return evaluateAnswer(x % target.modulus, target).wholeExponent;
    };
    expect(whole('smooth-order', piTarget('smooth-order').secret)).toBe(true);
    expect(whole('partial-leak', piTarget('partial-leak').secret)).toBe(false);
    expect(whole('partial-leak', 564521n)).toBe(true);
  });

  it('names the first thing that went wrong in plain words', () => {
    const explain = (answer: bigint, target: Target): string => {
      const { title, detail } = explainAnswer(evaluateAnswer(answer, target), target);
      return `${title}: ${detail}`;
    };
    const all = piTarget('smooth-order');
    const part = piTarget('partial-leak');
    const answer = part.secret % part.modulus;

    expect(explain(all.secret, all)).toBe(
      'Secret exponent recovered: g raised to your x is h. The largest prime factor of the order is 5, so each digit of x had at most 5 possible values.');
    expect(explain(answer, part)).toBe(
      'Small part of the exponent recovered: Your number is x mod 564522, which is about 19 of the 256 bits of x. The whole exponent was not found. The rest of x belongs to a prime factor of 237 bits, and that is far too large to search.');
    expect(explain(564521n, makeTarget('partial-leak', 564521n))).toContain('This x is so small that you found all of it.');

    expect(explain(all.secret + 5n, all)).toBe(
      'g raised to your x is not h: Checked part by part, your number is right modulo 5, but wrong modulo 2^89 and 3^23.');
    expect(explain(all.secret + 1n, all)).toBe(
      'g raised to your x is not h: Checked part by part, your number is wrong modulo 2^89, 3^23 and 5.');
    expect(explain(answer + 42n, part)).toBe(
      'This is not x mod 564522: Checked part by part, your number is right modulo 2, 3 and 7, but wrong modulo 13441.');

    expect(explain(all.secret + all.modulus, all)).toBe(
      'Right remainder, but the number is too large: Your number and x leave the same remainder after division by the order. Return that remainder itself, which is smaller than the order.');
    expect(explain(answer + 564522n, part)).toBe(
      'Right remainder, but the number is too large: Your number and x leave the same remainder after division by 564522. Return that remainder itself, which is smaller than 564522.');
    // A number that is both wrong and too large is called wrong.
    expect(explain(answer + 564523n, part)).toContain('This is not x mod 564522');
  });

  it('stops the game on a wrong return type, a wrong length, an argument to info() or too many calls', async () => {
    const target = piTarget('smooth-order');
    const game = createExponentChallenge('smooth-order', { target });
    expect(game.parseResult(toBytes(258n))).toBe(258n);
    for (const wrong of [7, '7', null, [1, 2], { x: 7 }]) {
      expect(() => game.parseResult(wrong)).toThrow(/must return your number as bytes.*x\.to_bytes\(16, "big"\)/);
    }
    for (const length of [0, 15, 17, 32]) {
      expect(() => game.parseResult(new Uint8Array(length))).toThrow(`exactly 16 bytes, but it returned ${length}`);
    }
    // A call with nothing between the parentheses arrives as an empty list.
    for (const empty of [[], null, undefined]) expect(await game.oracles.info(empty)).toMatchObject({ g: '14' });
    for (const argument of ['h', 0, false, [[]], {}, new Uint8Array()]) {
      const strict = createExponentChallenge('smooth-order', { target });
      await expect(strict.oracles.info(argument)).rejects.toThrow(/nothing between the parentheses/);
      await expect(strict.oracles.info(null)).rejects.toThrow(/ended/);
    }

    // The call limit comes first, and then the argument, as in the kit.
    for (const ninthCall of [null, 'h']) {
      const busy = createExponentChallenge('smooth-order', { target });
      for (let call = 0; call < INFO_LIMIT; call += 1) await busy.oracles.info(null);
      await expect(busy.oracles.info(ninthCall)).rejects.toThrow(/at most 8 calls/);
    }
  });

  it('records the secret, the answer and every check after the game', async () => {
    const target = piTarget('partial-leak');
    const { x, h, answer, answer_hex } = fixture.targets.find((line) => line.exercise === 'partial-leak')!;
    const { p, g, order } = fixture.groups['partial-leak'];
    const facts = { exercise: 'partial-leak', p, g, h, order, secret_x: x, asked_for: 'x mod 564522' };

    const won = createExponentChallenge('partial-leak', { target });
    expect((await won.finish(won.parseResult(fromHex(answer_hex)))).record).toEqual({
      ...facts, returned_number: answer, in_range: true, right_remainder: true,
      right_modulo: ['2', '3', '7', '13441'], wrong_modulo: [], whole_exponent_found: false,
    });
    const lost = createExponentChallenge('partial-leak', { target });
    expect((await lost.finish(BigInt(answer) + 42n)).record).toEqual({
      ...facts, returned_number: String(BigInt(answer) + 42n), in_range: true, right_remainder: false,
      right_modulo: ['2', '3', '7'], wrong_modulo: ['13441'], whole_exponent_found: false,
    });
    const tooLarge = createExponentChallenge('partial-leak', { target });
    expect((await tooLarge.finish(BigInt(answer) + 564522n)).record).toMatchObject({ in_range: false, right_remainder: true });
  });
});
