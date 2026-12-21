/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/exponent-recovery.ts';
export const testFile = 'src/challenge/exponent-recovery.test.ts';

const contract = 'pins the limits, the two groups and the values that info() discloses';
const published = 'reproduces every PARI/GP target and the textbook example';
const newGame = 'draws a new exponent from the whole range for every game';
const conditions = 'needs the right remainder and a number in range, each on its own';
const parts = 'checks each prime power on its own and says whether all of x was found';
const words = 'names the first thing that went wrong in plain words';
const errors = 'stops the game on a wrong return type, a wrong length, an argument to info() or too many calls';
const record = 'records the secret, the answer and every check after the game';

export const mutations = [
  // The two win conditions, each removed or loosened on its own.
  { name: 'the first number that is too large still counts', owner: conditions,
    before: 'const inRange = answer < modulus;',
    after: 'const inRange = answer <= modulus;' },
  { name: 'every remainder counts as right', owner: conditions,
    before: 'const rightRemainder = agreesModulo(modulus);',
    after: 'const rightRemainder = agreesModulo(1n);' },
  { name: 'only the smallest prime power has to be right', owner: conditions,
    before: 'const rightRemainder = agreesModulo(modulus);',
    after: 'const rightRemainder = agreesModulo(factors[0].prime);' },
  { name: 'the range is dropped from the win', owner: conditions,
    before: 'won: inRange && rightRemainder,',
    after: 'won: rightRemainder,' },
  { name: 'the right remainder is dropped from the win', owner: conditions,
    before: 'won: inRange && rightRemainder,',
    after: 'won: inRange,' },
  { name: 'h is not projected before the check', owner: published,
    before: 'h: pow(h, cofactor, p), order: modulus',
    after: 'h, order: modulus' },
  { name: 'g is not projected before the check', owner: published,
    before: 'g: pow(g, cofactor, p), h: pow(h',
    after: 'g, h: pow(h' },

  // The groups, the part of x that is asked for, and the secret.
  { name: 'the two groups are swapped', owner: contract,
    before: "'smooth-order': 'smooth', 'partial-leak': 'arena'",
    after: "'smooth-order': 'arena', 'partial-leak': 'smooth'" },
  { name: 'the prime 13441 no longer counts as small', owner: contract,
    before: 'export const LARGEST_SMALL_PRIME = 20_000n;',
    after: 'export const LARGEST_SMALL_PRIME = 10_000n;' },
  { name: 'exponents in the order are ignored', owner: contract,
    before: 'product * prime ** BigInt(exponent), 1n)',
    after: 'product * prime, 1n)' },
  { name: 'every game has the same secret', owner: newGame,
    before: 'return makeTarget(exercise, randomBelow(group.order));',
    after: 'return makeTarget(exercise, group.order - 7n);' },
  { name: 'h changes from one call to the next in one game', owner: newGame,
    before: '          return info;',
    after: "          return { ...info, h: String(drawTarget(exercise).statement.h) };" },
  { name: 'the secret comes from the lower half of the range', owner: newGame,
    before: 'randomBelow(group.order)',
    after: 'randomBelow(group.order / 2n)' },

  // What info() hands out, and how often.
  { name: 'p is withheld', owner: contract,
    before: '    p: String(p),\n    g: String(g),\n    h: String(h),\n    order: String(order),\n    factors:',
    after: "    p: '',\n    g: String(g),\n    h: String(h),\n    order: String(order),\n    factors:" },
  { name: 'g is withheld', owner: contract,
    before: '    p: String(p),\n    g: String(g),\n    h: String(h),\n    order: String(order),\n    factors:',
    after: "    p: String(p),\n    g: '',\n    h: String(h),\n    order: String(order),\n    factors:" },
  { name: 'h is replaced by g', owner: contract,
    before: '    p: String(p),\n    g: String(g),\n    h: String(h),\n    order: String(order),\n    factors:',
    after: '    p: String(p),\n    g: String(g),\n    h: String(g),\n    order: String(order),\n    factors:' },
  { name: 'the order is one too large', owner: contract,
    before: '    p: String(p),\n    g: String(g),\n    h: String(h),\n    order: String(order),\n    factors:',
    after: '    p: String(p),\n    g: String(g),\n    h: String(h),\n    order: String(order + 1n),\n    factors:' },
  { name: 'the exponents of the factors are withheld', owner: contract,
    before: '[String(prime), exponent])',
    after: '[String(prime), 1])' },
  { name: 'the secret is handed out', owner: contract,
    before: '  const info: WireValue = {\n',
    after: '  const info: WireValue = {\n    x: String(target.secret),\n' },
  { name: 'more free calls than the page says', owner: contract,
    before: 'export const INFO_LIMIT = 8;',
    after: 'export const INFO_LIMIT = 9;' },
  { name: 'the call limit is not enforced', owner: errors,
    before: 'publicLimit: INFO_LIMIT,',
    after: 'publicLimit: INFO_LIMIT + 1,' },
  { name: 'info() accepts an argument', owner: errors,
    before: 'if (!empty) throw',
    after: 'if (false && !empty) throw' },
  { name: 'info() refuses a call with nothing between the parentheses', owner: errors,
    before: '(Array.isArray(argument) && argument.length === 0)',
    after: 'false' },
  { name: 'a list with something in it counts as nothing', owner: errors,
    before: '(Array.isArray(argument) && argument.length === 0)',
    after: 'Array.isArray(argument)' },
  { name: 'an answer that is too short is accepted', owner: errors,
    before: 'if (raw.length !== ANSWER_BYTES) {',
    after: 'if (raw.length > ANSWER_BYTES) {' },

  // How the answer is read. Wrong answers must be errors, never losses or wins.
  { name: 'the least significant byte comes first', owner: published,
    before: 'return raw.reduce(',
    after: 'return raw.reverse().reduce(' },
  { name: 'an answer of any length is accepted', owner: errors,
    before: 'if (raw.length !== ANSWER_BYTES) {',
    after: 'if (false && raw.length !== ANSWER_BYTES) {' },
  { name: 'a plain number is accepted', owner: errors,
    before: '  if (!(raw instanceof Uint8Array)) {',
    after: "  if (typeof raw === 'number') return BigInt(raw);\n  if (!(raw instanceof Uint8Array)) {" },
  { name: 'the answer has a different length', owner: contract,
    before: 'export const ANSWER_BYTES = 16;',
    after: 'export const ANSWER_BYTES = 32;' },

  // What the student is told after the game.
  { name: 'every prime power is reported as right', owner: parts,
    before: 'right: agreesModulo(prime ** BigInt(exponent)),',
    after: 'right: true,' },
  { name: 'only the first digit of a prime power is checked', owner: parts,
    before: 'right: agreesModulo(prime ** BigInt(exponent)),',
    after: 'right: agreesModulo(prime),' },
  { name: 'a part of x is reported as the whole exponent', owner: parts,
    before: 'wholeExponent: verify(statement, answer),',
    after: 'wholeExponent: rightRemainder,' },
  { name: 'right and wrong parts are swapped in the explanation', owner: words,
    before: 'result.parts.filter((part) => part.right === right)',
    after: 'result.parts.filter((part) => part.right !== right)' },
  { name: 'a wrong number is explained as too large', owner: words,
    before: 'if (!result.rightRemainder) {',
    after: 'if (result.inRange) {' },
  { name: 'the largest prime factor is named wrongly', owner: words,
    before: '(prime > largest ? prime : largest)',
    after: '(largest > 0n ? largest : prime)' },
  { name: 'the two checks are swapped in the record', owner: record,
    before: '          in_range: result.inRange,',
    after: '          in_range: result.rightRemainder,' },
  { name: 'the record shows h in place of the secret', owner: record,
    before: 'secret_x: String(target.secret),',
    after: 'secret_x: String(h),' },
];
