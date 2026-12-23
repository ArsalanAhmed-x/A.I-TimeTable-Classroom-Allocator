import test from 'node:test';
import assert from 'node:assert/strict';

import { IT_TOWER_ROOMS } from '../data/itTowerRooms.js';
import {
  isRoomFree,
  hasEnoughCapacity,
  matchesRoomType,
  isTeacherFree,
  isSectionFree,
  checkActionConstraints,
  getValidActions,
} from '../js/engine/constraints.js';

const roomsById = new Map(IT_TOWER_ROOMS.map((r) => [r.id, r]));

test('Constraint 1: room must be free at the same (day, slot)', () => {
  const existing = [{ roomId: 'IT-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', day: 'Mon', slot: '10:30' }];
  assert.equal(isRoomFree(existing, 'IT-301', 'Mon', '10:30'), false);
  assert.equal(isRoomFree(existing, 'IT-301', 'Tue', '10:30'), true);
  assert.equal(isRoomFree(existing, 'IT-302', 'Mon', '10:30'), true);
});

test('Constraint 2: room capacity must be >= class students', () => {
  const lab203 = roomsById.get('IT-Lab-203'); // capacity 35
  assert.equal(hasEnoughCapacity(lab203, { students: 35 }), true);
  assert.equal(hasEnoughCapacity(lab203, { students: 30 }), true);
  assert.equal(hasEnoughCapacity(lab203, { students: 36 }), false);
});

test('Constraint 3: lab classes only in labs, lecture classes only in lecture halls', () => {
  const lab201 = roomsById.get('IT-Lab-201');
  const hall301 = roomsById.get('IT-301');

  assert.equal(matchesRoomType(lab201, { type: 'lab' }), true);
  assert.equal(matchesRoomType(lab201, { type: 'lecture' }), false);
  assert.equal(matchesRoomType(hall301, { type: 'lecture' }), true);
  assert.equal(matchesRoomType(hall301, { type: 'lab' }), false);
});

test('Constraint 4: teacher cannot teach two classes at the same (day, slot)', () => {
  const existing = [{ roomId: 'IT-301', teacher: 'Dr. S. Raza', section: 'BSCS-3A', day: 'Mon', slot: '08:30' }];
  assert.equal(isTeacherFree(existing, 'Dr. S. Raza', 'Mon', '08:30'), false);
  assert.equal(isTeacherFree(existing, 'Dr. S. Raza', 'Mon', '10:30'), true);
  assert.equal(isTeacherFree(existing, 'Ms. N. Ali', 'Mon', '08:30'), true);
});

test('Constraint 5: section cannot attend two classes at the same (day, slot)', () => {
  const existing = [{ roomId: 'IT-301', teacher: 'Prof. A. Khan', section: 'BSCS-3A', day: 'Mon', slot: '10:30' }];
  assert.equal(isSectionFree(existing, 'BSCS-3A', 'Mon', '10:30'), false);
  assert.equal(isSectionFree(existing, 'BSCS-3A', 'Tue', '10:30'), true);
  assert.equal(isSectionFree(existing, 'BSCS-3B', 'Mon', '10:30'), true);
});

test('checkActionConstraints reports every failed rule accurately', () => {
  const existing = [
    {
      roomId: 'IT-Lab-203',
      teacher: 'Prof. A. Khan',
      section: 'BSCS-3A',
      day: 'Mon',
      slot: '08:30',
    },
  ];
  const cls = {
    code: 'MT-201',
    teacher: 'Prof. A. Khan',
    section: 'BSCS-3A',
    students: 48,
    type: 'lecture',
  };
  const result = checkActionConstraints(existing, cls, roomsById.get('IT-Lab-203'), 'Mon', '08:30');
  assert.equal(result.valid, false);
  assert.equal(result.violations.length, 5);

  const ok = checkActionConstraints(existing, cls, roomsById.get('IT-403'), 'Tue', '10:30');
  assert.equal(ok.valid, true);
  assert.equal(ok.violations.length, 0);
});

test('getValidActions filters strictly in deterministic rooms -> days -> slots order', () => {
  const problem = {
    classes: [{ code: 'MT-201', teacher: 'Dr. S. Raza', section: 'BSCS-3B', students: 48, type: 'lecture' }],
    rooms: [roomsById.get('IT-Lab-201'), roomsById.get('IT-302'), roomsById.get('IT-301'), roomsById.get('IT-403')],
    days: ['Mon', 'Tue'],
    slots: [
      { time: '08:30', awkward: true },
      { time: '10:30', awkward: false },
    ],
  };

  const actions = getValidActions({ assignments: [], nextIndex: 0, g: 0 }, problem);
  // Only IT-301 (50) and IT-403 (55) fit 48 lecture students -> 2 rooms * 2 days * 2 slots = 8.
  assert.equal(actions.length, 8);
  assert.equal(actions[0].room.id, 'IT-301');
  assert.equal(actions[0].day, 'Mon');
  assert.equal(actions[0].slot, '08:30');
  assert.equal(actions[4].room.id, 'IT-403');
  assert.equal(actions[7].slot, '10:30');
});
