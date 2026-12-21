/**
 * Challenge game: recover a secret exponent x from h = g^x mod p.
 *
 * Every game draws a new x in one of the lab's own toy groups. The student receives public
 * values only: p, g, h, the order of g and the prime factors of that order. The answer is
 * judged by the lab's independent verifier. Nothing here solves a logarithm.
 */

import {
  createBudgetedGame,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import { instance } from '../group/instances';
import type { Factor } from '../group/zp';
import { mod, pow, randomBelow } from '../nt/modarith';
import { verify, type Statement } from '../verify/verify';

/** The first group has an order with small prime factors only. The second has one very large one. */
export type ExponentExercise = 'smooth-order' | 'partial-leak';

/** `oracle.info()` is free and always returns the same values within one game. */
export const INFO_LIMIT = 8;
/** An answer is one number in exactly this many bytes, most significant byte first. */
export const ANSWER_BYTES = 16;
/** Exhibit 2 also skips every prime factor above this size. */
export const LARGEST_SMALL_PRIME = 20_000n;

const GROUPS: Readonly<Record<ExponentExercise, string>> = { 'smooth-order': 'smooth', 'partial-leak': 'arena' };

type FieldStatement = Extract<Statement, { kind: 'field' }>;

/** One game: the public values, the secret behind them, and how much of it is asked for. */
export interface Target {
  readonly statement: FieldStatement;
  readonly factors: readonly Factor[];
  readonly secret: bigint;
  /** The program must return x modulo this number: the product of the small prime powers of the order. */
  readonly modulus: bigint;
}

export interface AnswerEvaluation {
  /** The number is smaller than the modulus this exercise asks for. */
  readonly inRange: boolean;
  /** The number and x leave the same remainder after division by that modulus. */
  readonly rightRemainder: boolean;
  readonly won: boolean;
  /** The same check for each prime power on its own. It helps the student and decides nothing. */
  readonly parts: readonly { readonly name: string; readonly right: boolean }[];
  /** g raised to the number is h, so all of x was found. */
  readonly wholeExponent: boolean;
}

/** The public values that belong to one secret exponent. */
export function makeTarget(exercise: ExponentExercise, secret: bigint): Target {
  const { statement, factors } = instance(GROUPS[exercise], undefined, secret);
  if (statement.kind !== 'field') throw new Error('This game needs a group of numbers modulo p.');
  const modulus = factors
    .filter(({ prime }) => prime <= LARGEST_SMALL_PRIME)
    .reduce((product, { prime, exponent }) => product * prime ** BigInt(exponent), 1n);
  return { statement, factors, secret, modulus };
}

/** A new secret exponent, uniform from 0 to the order minus 1. */
export function drawTarget(exercise: ExponentExercise): Target {
  const { group } = instance(GROUPS[exercise]);
  return makeTarget(exercise, randomBelow(group.order));
}

/** Raise g and h to order / modulus. The new statement is about x modulo `modulus` and nothing else. */
function project({ p, g, h, order }: FieldStatement, modulus: bigint): FieldStatement {
  const cofactor = order / modulus;
  return { kind: 'field', p, g: pow(g, cofactor, p), h: pow(h, cofactor, p), order: modulus };
}

/** Run the lab's verifier on one answer and state each win condition separately. */
export function evaluateAnswer(answer: bigint, { statement, factors, modulus }: Target): AnswerEvaluation {
  const agreesModulo = (part: bigint): boolean => verify(project(statement, part), mod(answer, part));
  const inRange = answer < modulus;
  const rightRemainder = agreesModulo(modulus);
  return {
    inRange,
    rightRemainder,
    won: inRange && rightRemainder,
    parts: factors.filter(({ prime }) => modulus % prime === 0n).map(({ prime, exponent }) => ({
      name: exponent === 1 ? String(prime) : `${prime}^${exponent}`,
      right: agreesModulo(prime ** BigInt(exponent)),
    })),
    wholeExponent: verify(statement, answer),
  };
}

const partNames = (result: AnswerEvaluation, right: boolean): string[] =>
  result.parts.filter((part) => part.right === right).map((part) => part.name);

const inWords = (names: readonly string[]): string =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join('');

const bitLength = (value: bigint): number => value.toString(2).length;

/** Say what happened in plain words, naming the first condition that failed. */
export function explainAnswer(
  result: AnswerEvaluation,
  { statement: { order }, factors, modulus }: Target,
): { readonly title: string; readonly detail: string } {
  const asksForAllOfX = modulus === order;
  const modulusName = asksForAllOfX ? 'the order' : String(modulus);
  const largestPrime = factors.reduce((largest, { prime }) => (prime > largest ? prime : largest), 0n);

  if (result.won && asksForAllOfX) {
    return {
      title: 'Secret exponent recovered',
      detail: `g raised to your x is h. The largest prime factor of the order is ${largestPrime}, so each digit of x had at most ${largestPrime} possible values.`,
    };
  }
  if (result.won) {
    return {
      title: 'Small part of the exponent recovered',
      detail: `Your number is x mod ${modulus}, which is about ${Math.round(Math.log2(Number(modulus)))} of the ${bitLength(order)} bits of x. ${result.wholeExponent
        ? 'This x is so small that you found all of it.'
        : `The whole exponent was not found. The rest of x belongs to a prime factor of ${bitLength(largestPrime)} bits, and that is far too large to search.`}`,
    };
  }
  if (!result.rightRemainder) {
    const right = inWords(partNames(result, true));
    const wrong = inWords(partNames(result, false));
    return {
      title: asksForAllOfX ? 'g raised to your x is not h' : `This is not x mod ${modulus}`,
      detail: `Checked part by part, your number is ${right ? `right modulo ${right}, but ` : ''}wrong modulo ${wrong}.`,
    };
  }
  return {
    title: 'Right remainder, but the number is too large',
    detail: `Your number and x leave the same remainder after division by ${modulusName}. Return that remainder itself, which is smaller than ${modulusName}.`,
  };
}

function readNumber(raw: unknown): bigint {
  const advice = `Use x.to_bytes(${ANSWER_BYTES}, "big").`;
  if (!(raw instanceof Uint8Array)) {
    throw new Error(`recover(oracle) must return your number as bytes. ${advice}`);
  }
  if (raw.length !== ANSWER_BYTES) {
    throw new Error(`recover(oracle) must return exactly ${ANSWER_BYTES} bytes, but it returned ${raw.length}. ${advice}`);
  }
  return raw.reduce((number, byte) => number * 256n + BigInt(byte), 0n);
}

export interface ExponentChallengeOptions {
  /** A fixed target for tests. Real games always draw a new exponent. */
  readonly target?: Target;
}

/** One fresh game for the browser Challenge. */
export function createExponentChallenge(
  exercise: ExponentExercise,
  options: ExponentChallengeOptions = {},
): StudentGame<bigint> {
  const target = options.target ?? drawTarget(exercise);
  const { p, g, h, order } = target.statement;
  // These numbers are too large for a JSON number, so they travel as decimal text.
  const info: WireValue = {
    p: String(p),
    g: String(g),
    h: String(h),
    order: String(order),
    factors: Object.fromEntries(target.factors.map(({ prime, exponent }) => [String(prime), exponent])),
  };

  return createBudgetedGame<bigint>({
    budget: 0,
    publicLimit: INFO_LIMIT,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = argument === null || argument === undefined || (Array.isArray(argument) && argument.length === 0);
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');
          return info;
        },
      },
    },
    parseResult: readNumber,
    judge(answer: bigint): KitJudgement {
      const result = evaluateAnswer(answer, target);
      return {
        won: result.won,
        ...explainAnswer(result, target),
        record: {
          exercise,
          p: String(p),
          g: String(g),
          h: String(h),
          order: String(order),
          secret_x: String(target.secret),
          asked_for: `x mod ${target.modulus}`,
          returned_number: String(answer),
          in_range: result.inRange,
          right_remainder: result.rightRemainder,
          right_modulo: partNames(result, true),
          wrong_modulo: partNames(result, false),
          whole_exponent_found: result.wholeExponent,
        },
      };
    },
  });
}
