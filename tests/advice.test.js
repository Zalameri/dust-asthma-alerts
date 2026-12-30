import test from 'node:test';
import assert from 'node:assert/strict';
import { advice, headline, CAUSES } from '../src/advice.js';
import { LEVELS } from '../src/risk.js';

test('every level has a headline and advice, and the arrays match LEVELS', () => {
  for (const l of LEVELS) {
    assert.ok(headline(l.id).length > 5);
    assert.ok(advice(l.id, 'none', 'dust').length >= 1);
  }
  assert.equal(headline(null), 'لا توجد بيانات');
});
test('asthma advice mentions the reliever inhaler and the doctor plan, never a dose', () => {
  const t = advice(2, 'asthma', 'dust').join(' ');
  assert.match(t, /بخاخ الإنقاذ/);
  assert.match(t, /طبيبك/);
  assert.doesNotMatch(t, /\d+\s*(مغ|ملغ|mg|بخة)/);
});
test('dust advice mentions an N95 mask, ozone advice does not', () => {
  assert.match(advice(2, 'none', 'dust').join(' '), /N95/);
  assert.doesNotMatch(advice(2, 'none', 'ozone').join(' '), /N95/);
});
test('the highest level adds the warning signs and medical care line', () => {
  assert.match(advice(3, 'none', 'dust').join(' '), /الرعاية الطبية/);
  assert.doesNotMatch(advice(2, 'none', 'dust').join(' '), /الرعاية الطبية/);
});
test('good air gives no restriction advice', () => {
  assert.doesNotMatch(advice(0, 'none', 'dust').join(' '), /أغلق النوافذ/);
  assert.ok(CAUSES.dust);
});
