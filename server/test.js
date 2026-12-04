// Run: node server/test.js  -- drives the room referee without Cloudflare.
import assert from 'assert';
import BANK from '../data.js';
import { Game } from './src/room.js';

const inbox = {}, all = [];
const g = new Game({ send: (id, m) => (inbox[id] ||= []).push(m), broadcast: m => all.push(m), swatMs: 10 });
const last = () => all.at(-1);
const answerOf = () => BANK.terms.find(q => q.ms[0] === last().q.ms).ms[1];

g.message('a', { t: 'hello', name: 'Ali', av: 0, token: 'ta' });
g.message('b', { t: 'hello', name: '<b>Siti</b>', av: 99, token: 'tb' });
assert.equal(last().players.length, 2);
assert.equal(last().host, inbox.a[0].pid, 'first in is host');
assert(!JSON.stringify(last()).includes('ta'), 'tokens never broadcast');

g.message('b', { t: 'start' }); assert.equal(last().phase, 'lobby', 'only host starts');
g.message('a', { t: 'start', sub: 'kimia', base: 8, strict: false });
assert.equal(last().phase, 'play');
assert(!('ms' in BANK.terms[0] && JSON.stringify(last()).includes(`"${answerOf()}"`)), 'answer not leaked');

g.message('b', { t: 'answer', text: answerOf() }); assert.equal(last().cur, 0, 'not your turn');
g.message('a', { t: 'answer', text: 'zzzz' }); assert.equal(last().ev.k, 'wrong');
g.message('a', { t: 'answer', text: answerOf() });
assert.equal(last().ev.k, 'right'); assert.equal(last().cur, 1, 'turn passes');

// refresh mid-game keeps the seat; strangers can't join a started room
g.close('b'); assert.equal(last().players[1].on, false);
g.message('b2', { t: 'hello', name: 'Siti', av: 1, token: 'tb' }); assert.equal(last().players[1].on, true);
g.message('c', { t: 'hello', name: 'Late', token: 'tc' }); assert.equal(inbox.c[0].why, 'started');

// fuse pops on Siti 3 times -> Ali wins
g.fuseEnd = Date.now(); g.arm();
await new Promise(r => setTimeout(r, 60));
assert.equal(all.findLast(m => m.ev?.k === 'pop').ev.seat, 1);
for (let i = 0; i < 2; i++) { g.cur = 1; g.fuseEnd = Date.now(); g.arm(); await new Promise(r => setTimeout(r, 60)); }
assert.equal(last().phase, 'over'); assert.equal(last().ev.k, 'win'); assert.equal(last().ev.seat, 0);
console.log('room: all checks pass');
process.exit(0);
