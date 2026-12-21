import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import partialLeakSolution from '../python/solutions/partial_leak.py?raw';
import smoothOrderSolution from '../python/solutions/smooth_order.py?raw';
import partialLeakStarter from '../python/starters/partial_leak.py?raw';
import smoothOrderStarter from '../python/starters/smooth_order.py?raw';
import { ANSWER_BYTES, INFO_LIMIT, createExponentChallenge } from './challenge/exponent-recovery';

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return new Uint8Array(); }';

const INFO_HINT = 'def recover(oracle) -> bytes. Call oracle.info() with nothing between the parentheses. It returns a dictionary. "p", "g", "h" and "order" are numbers written as text. "factors" is a dictionary from each prime factor of the order, written as text, to its exponent.';

const BUDGET = `Reading the values is free, and you may do it up to ${INFO_LIMIT} times. Your program does all the arithmetic itself, and it has 4 seconds for each game. You get one answer per game.`;

const READING = [
  { href: 'https://doi.org/10.1109/TIT.1978.1055817', label: 'Pohlig and Hellman (1978), the paper that this attack is named after' },
];

export const smoothOrder: StudentExercise<bigint> = {
  id: 'log-smooth-order',
  label: 'Recover all of x when the order is smooth',
  description:
    'You know h = g^x mod p and you want x. The order of g is the number of different powers that g has. Here the order is smooth: it is a product of small primes.',
  inputHint: `Return x as exactly ${ANSWER_BYTES} bytes, with the most significant byte first: x.to_bytes(${ANSWER_BYTES}, "big").`,
  apiHint: INFO_HINT,
  metric: {
    kind: 'recovery',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when your x is smaller than the order and this lab’s verifier finds that g raised to your x is h. The result is about this one toy group. It says nothing about the groups that real systems use.',
  },
  card: {
    construction:
      'The group is the numbers from 1 to p − 1, multiplied modulo p. Here p is a prime of 128 bits and g is 14. The order of g is 2^89 · 3^23 · 5, so there are about 2^128 possible values of x.',
    game: 'Every game draws a new x at random, from 0 to the order minus 1, and shows you h = g^x mod p. Return x.',
    budget: BUDGET,
    predict:
      'Before you run anything, estimate how many values of x a program can try in 4 seconds, and compare that with 2^128.',
    notes: [
      'Exhibit 2 solves the same group. After a run, copy h from “Last completed game”. In Exhibit 2, press “Load 128-bit smooth modulus”, paste h into “Target h” and press “Solve the logarithm”. There you can compare every digit.',
    ],
    links: READING,
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: smoothOrderStarter, apiHint: INFO_HINT },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: smoothOrderSolution,
    title: 'Find x one small digit at a time',
    prediction: 'Every fresh game is won: 100% success.',
    explanation:
      'Raise g to the order divided by 5, and the result has only 5 different powers. So at most 5 tries give the remainder of x after division by 5. The part 2^89 needs one more idea. The program writes the remainder of x after division by 2^89 in base 2 and finds its 89 digits one at a time, with at most 2 tries for each digit. It does the same for 3^23 in base 3. Then the Chinese remainder theorem (CRT) joins the three remainders into x. That is at most 252 tries instead of about 2^128. The large p did not help, because every prime factor of the order is small. If the order of g is one large prime, this attack has nothing to split.',
  },
  createGame: () => createExponentChallenge('smooth-order'),
};

export const partialLeak: StudentExercise<bigint> = {
  id: 'log-partial-leak',
  label: 'Recover a part of x when one prime factor is large',
  description:
    'This order has four small prime factors and one very large one. The same attack still finds something, but not all of x.',
  inputHint: `Return the remainder of x after division by 564522, as exactly ${ANSWER_BYTES} bytes with the most significant byte first: r.to_bytes(${ANSWER_BYTES}, "big").`,
  apiHint: INFO_HINT,
  metric: {
    kind: 'recovery',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when your number is smaller than 564522 and is the remainder of x after division by 564522. A win means that a small part of x leaked from this toy group. It does not mean that all of x was found.',
  },
  card: {
    construction:
      'Here p is a prime of 256 bits and g is 5. The order of g is 2 · 3 · 7 · 13441 · q, where q is a prime of 237 bits. The four small primes multiply to 564522.',
    game: 'Every game draws a new x at random, from 0 to the order minus 1, and shows you h = g^x mod p. Return x mod 564522, the remainder of x after division by 564522.',
    budget: BUDGET,
    predict:
      'Before you run anything, decide how many of the 256 bits of x this attack can find, and which number stops it.',
    notes: [
      'Exhibit 2 has this group too: press “Load ZK Arena fixture”. There, a remainder is called a residue.',
      'This group is not safe either. A p of 256 bits is too small for real use, because other attacks, such as index calculus in Exhibit 4, depend on the size of p.',
    ],
    links: READING,
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: partialLeakStarter, apiHint: INFO_HINT },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: partialLeakSolution,
    title: 'Use the small primes and stop at the large one',
    prediction: 'Every fresh game is won: 100% success. The whole exponent is not found.',
    explanation:
      'The program uses the same step for the primes 2, 3, 7 and 13441, with at most 13453 tries in all. CRT joins the four remainders into x mod 564522, which is about 19 of the 256 bits of x. You can also keep 564522 in one piece and try up to 564522 values, but splitting it takes far fewer tries. For the prime of 237 bits, trying every value would take about 2^237 tries, and even baby-step giant-step needs about 2^118 steps. So the attack stops, and the rest of x stays unknown. A well-designed system uses a much larger p and a g whose order is one large prime. Then this attack does not find even a small part of x.',
  },
  createGame: () => createExponentChallenge('partial-leak'),
};

export function mountLogForgeChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [smoothOrder, partialLeak],
    kind: 'Recover',
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Recover a secret exponent from a group that is far too large to search.',
    intro:
      'Exhibit 2, “Digit lifting”, recovers an exponent one digit at a time. Now you write that attack yourself in Python and measure how often it works. You try it on two groups: the order of the first one has small prime factors only, and the order of the second one also has a very large prime factor. Compare how much of the secret each group gives away.',
    rules:
      'Every game draws a new secret exponent x. You win the first exercise when your x is smaller than the order and g raised to your x is h. You win the second exercise when your number is smaller than 564522 and is the remainder of x after division by 564522. An exception, a wrong return type or a timeout stops the run as an error. It is never counted as a win.',
    runtimeHint:
      'Every game starts your program again from the beginning, with a new x. Your Python runs inside this page, in a separate worker. A program that needs more than 4 seconds for one game is stopped, and the next run starts clean.',
    traceHint:
      'This shows what your program received and how your number was checked. The secret x is never sent to your program. The exported results contain it, so you can compare it with your answer after the game.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Write down how many values of x you think a program can try in 4 seconds. Compare that number with the order of the first group.',
        'Run each starter without changing it. It always returns 0. Work out how likely that is to win in each exercise.',
        'Write the attack for the first group. Count how many values it tries in one game.',
        'Write the attack for the second group. Name the number that stops it.',
        'Describe an order for which this attack finds nothing at all.',
      ],
      handIn: 'Hand in your two programs, the exported results and one sentence that answers the last step.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'log-forge-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'log-forge-challenge.json',
  });
}
