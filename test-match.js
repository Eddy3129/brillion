// Run: node test-match.js
const assert = require('assert');
const { check } = require('./match.js');

const iso = ['isotope', 'isotop'], isoRel = ['isomer', 'nucleon'];
assert.equal(check('Isotopes', iso, isoRel).kind, 'exact');
assert.equal(check('isotop-isotop', iso, isoRel).kind, 'exact');   // BM reduplicated plural
assert.equal(check('isotpe', iso, isoRel).kind, 'fuzzy');
assert.equal(check('isomer', iso, isoRel).kind, 'hint');
assert.equal(check('iso', iso, isoRel).kind, 'miss');
assert.equal(check('', iso, isoRel).kind, 'miss');

assert.equal(check('mitosiss', ['mitosis'], ['meiosis']).kind, 'fuzzy');
assert.equal(check('meiosis', ['mitosis'], ['meiosis']).kind, 'hint');
assert.equal(check('miosis', ['mitosis'], ['meiosis']).kind, 'hint');   // ambiguous -> no free point

assert.equal(check('mold', ['mole', 'mol'], []).kind, 'miss');          // short words: no fuzzy
assert.equal(check('E.M.F.', ['electromotive force', 'emf'], []).kind, 'exact');
assert.equal(check('archimedes principle', ["Archimedes' principle"], []).kind, 'exact');
assert.equal(check('31/8/1957', ['31 Ogos 1957', '31 8 1957'], []).kind, 'exact');
assert.equal(check('Alkalis', ['alkali'], ['base']).kind, 'exact');
assert.equal(check('antibodies', ['antibody', 'antibodi'], ['antigen']).kind, 'exact');
assert.equal(check('specific heat capasity', ['specific heat capacity'], ['heat capacity']).kind, 'fuzzy');

// word family -> "close" nudge, not a point
const imm = ['immunity', 'keimunan', 'imuniti'];
assert.deepEqual(check('immune system', imm, []), { kind: 'close', word: 'immun' });
assert.equal(check('diffuse', ['diffusion', 'resapan'], []).kind, 'close');
assert.equal(check('neutral', ['neutralisation', 'peneutralan'], []).kind, 'close');
assert.equal(check('system', imm, []).kind, 'miss');
assert.equal(check('imm', imm, []).kind, 'miss');                        // too short to count as a root
assert.equal(check('immune system', imm, ['immune system']).kind, 'hint'); // explicit hint wins

console.log('match.js: all checks pass');
