import { useEffect, useState } from 'react';
import type { AttendanceEvents } from '../data/mock';
import { jParts } from './format';
import { fetchAttendance } from './records';
import type { AttendanceRow } from './studentStatus';

/**
 * The student's own late and absence records from the `attendance` table (RLS returns only their rows).
 * They are turned into the Jalali-keyed map that the attendance calendar and the home summary use.
 * Until the rows arrive (or if they cannot be read), the map is empty, so every school day shows as present.
 */
export function eventsFromRows(rows: AttendanceRow[]): AttendanceEvents {
  const out: AttendanceEvents = {};
  for (const r of rows) {
    const j = jParts(new Date(`${r.onDate}T12:00:00+03:30`));
    const key = `${j.year}-${j.month}-${j.day}`;
    if (out[key]) continue; // one state per day; the first record wins
    const label = r.kind === 'late' ? 'تاخیر' : r.excused ? 'غیبت موجه' : 'غیبت ناموجه';
    out[key] = {
      state: r.kind === 'late' ? 'late' : r.excused ? 'excused' : 'absent',
      note: r.note ? `${label} • ${r.note}` : label,
      partial: false,
    };
  }
  return out;
}

export function useAttendanceEvents(): AttendanceEvents {
  const [events, setEvents] = useState<AttendanceEvents>({});
  useEffect(() => {
    let alive = true;
    fetchAttendance().then((rows) => {
      if (alive && rows) setEvents(eventsFromRows(rows));
    });
    return () => {
      alive = false;
    };
  }, []);
  return events;
}
