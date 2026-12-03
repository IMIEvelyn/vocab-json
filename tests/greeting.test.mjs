import assert from 'node:assert/strict';
import test from 'node:test';
import {greetingAt} from '../dist/greeting.mjs';

test('uses the local date and the four teacher greeting boundaries', () => {
  const cases = [
    [0, 0, '老師，辛苦了。夜深了，早點休息。'],
    [4, 59, '老師，辛苦了。夜深了，早點休息。'],
    [5, 0, '老師，早安！祝今天上課順利。'],
    [10, 59, '老師，早安！祝今天上課順利。'],
    [11, 0, '老師，午安！今天也辛苦了。'],
    [16, 59, '老師，午安！今天也辛苦了。'],
    [17, 0, '老師，晚安！備課辛苦了。'],
    [23, 59, '老師，晚安！備課辛苦了。']
  ];
  for (const [hour, minute, message] of cases) {
    assert.deepEqual(greetingAt(new Date(2026, 11, 3, hour, minute)), {
      date: '2026 年 12 月 3 日・星期四',
      message
    });
  }
  assert.equal(greetingAt(new Date(2026, 11, 4, 0, 0)).date, '2026 年 12 月 4 日・星期五');
});
