// Hard constraint checks and valid action generator.
// Enforces all 5 scheduling constraints strictly without weakening correctness.
// Pure module: never imports UI code and never touches browser globals.

// Constraint 1: room must not already be booked at the same (day, slot).
export function isRoomFree(assignments, roomId, day, slot) {
  return !assignments.some(
    (item) => item.roomId === roomId && item.day === day && item.slot === slot
  );
}

// Constraint 2: room capacity must fit all students in the class.
export function hasEnoughCapacity(room, cls) {
  return room.capacity >= cls.students;
}

// Constraint 3: lab classes only in lab rooms; lecture classes only in lecture rooms.
export function matchesRoomType(room, cls) {
  return room.type === cls.type;
}

// Constraint 4: teacher cannot teach two classes at the same (day, slot).
export function isTeacherFree(assignments, teacher, day, slot) {
  return !assignments.some(
    (item) => item.teacher === teacher && item.day === day && item.slot === slot
  );
}

// Constraint 5: student section cannot attend two classes at the same (day, slot).
export function isSectionFree(assignments, section, day, slot) {
  return !assignments.some(
    (item) => item.section === section && item.day === day && item.slot === slot
  );
}

// Checks all 5 constraints together and returns detailed violation messages.
export function checkActionConstraints(assignments, cls, room, day, slot) {
  const violations = [];

  if (!isRoomFree(assignments, room.id, day, slot)) {
    violations.push(`Room ${room.id} is already occupied on ${day} ${slot}.`);
  }
  if (!hasEnoughCapacity(room, cls)) {
    violations.push(`Room ${room.id} capacity (${room.capacity}) < students (${cls.students}).`);
  }
  if (!matchesRoomType(room, cls)) {
    violations.push(`Class ${cls.code} (${cls.type}) cannot use ${room.id} (${room.type}).`);
  }
  if (!isTeacherFree(assignments, cls.teacher, day, slot)) {
    violations.push(`${cls.teacher} is already teaching on ${day} ${slot}.`);
  }
  if (!isSectionFree(assignments, cls.section, day, slot)) {
    violations.push(`Section ${cls.section} already has a class on ${day} ${slot}.`);
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

// Generates all valid actions for state.nextIndex in deterministic order: rooms -> days -> slots.
export function getValidActions(state, problem) {
  const { classes, rooms, days, slots } = problem;
  if (state.nextIndex >= classes.length) {
    return [];
  }

  const cls = classes[state.nextIndex];
  const actions = [];

  for (const room of rooms) {
    // Quick static checks skip impossible rooms before looping days and slots.
    if (!hasEnoughCapacity(room, cls) || !matchesRoomType(room, cls)) {
      continue;
    }

    for (const day of days) {
      for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
        const slotEntry = slots[slotIndex];
        const slotTime = typeof slotEntry === 'string' ? slotEntry : slotEntry.time;
        const awkward = typeof slotEntry === 'string' ? false : Boolean(slotEntry.awkward);

        if (
          isRoomFree(state.assignments, room.id, day, slotTime) &&
          isTeacherFree(state.assignments, cls.teacher, day, slotTime) &&
          isSectionFree(state.assignments, cls.section, day, slotTime)
        ) {
          actions.push({
            room,
            day,
            slot: slotTime,
            slotIndex,
            awkward,
          });
        }
      }
    }
  }

  return actions;
}

// Scans a full or partial timetable for any violation of the 5 hard constraints.
// Used by unit tests and Timetable Grid clash highlighting.
export function findTimetableClashes(assignments = [], roomsById = null) {
  const clashes = [];

  for (let i = 0; i < assignments.length; i += 1) {
    const a = assignments[i];

    // Check single-assignment rules (capacity and room type).
    if (a.roomCapacity !== undefined && a.roomCapacity < a.students) {
      clashes.push({
        index: i,
        indices: [i],
        type: 'capacity',
        message: `${a.code} (${a.students} students) exceeds ${a.roomId} capacity (${a.roomCapacity}).`,
      });
    }

    if (roomsById && roomsById.has(a.roomId)) {
      const room = roomsById.get(a.roomId);
      if (room.capacity < a.students) {
        clashes.push({
          index: i,
          indices: [i],
          type: 'capacity',
          message: `${a.code} (${a.students} students) exceeds ${room.id} capacity (${room.capacity}).`,
        });
      }
      if (a.classType && room.type !== a.classType) {
        clashes.push({
          index: i,
          indices: [i],
          type: 'roomType',
          message: `${a.code} (${a.classType}) does not match ${room.id} (${room.type}).`,
        });
      }
    }

    // Check pairwise clash rules (room, teacher, section at same day & slot).
    for (let j = i + 1; j < assignments.length; j += 1) {
      const b = assignments[j];
      if (a.day !== b.day || a.slot !== b.slot) continue;

      if (a.roomId === b.roomId) {
        clashes.push({
          index: i,
          indices: [i, j],
          type: 'room',
          message: `Room clash on ${a.day} ${a.slot}: ${a.code} and ${b.code} both use ${a.roomId}.`,
        });
      }
      if (a.teacher === b.teacher) {
        clashes.push({
          index: i,
          indices: [i, j],
          type: 'teacher',
          message: `Teacher clash on ${a.day} ${a.slot}: ${a.teacher} has ${a.code} and ${b.code}.`,
        });
      }
      if (a.section === b.section) {
        clashes.push({
          index: i,
          indices: [i, j],
          type: 'section',
          message: `Section clash on ${a.day} ${a.slot}: ${a.section} has ${a.code} and ${b.code}.`,
        });
      }
    }
  }

  return clashes;
}
