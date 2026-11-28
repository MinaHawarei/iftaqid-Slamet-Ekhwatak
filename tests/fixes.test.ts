import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseBirthday } from '../src/lib/birthday';
import { mergeContacts, parseExcelData } from '../src/lib/excel';
import { getNextContactId } from '../src/lib/queue';
import { Contact } from '../src/store/types';

const mk = (id: string, name: string, last: number | null): Contact => ({
  id, name, phones: [id], sources: [], lastContactAt: last, lastContactType: last ? 'call' : null, createdAt: 1
});

describe('birthday year-only', () => {
  it('does not read a bare year as an Excel serial', () => {
    expect(parseBirthday(1995)).toBeNull();
    expect(parseBirthday('1995')).toBeNull();
  });
  it('still reads real serials', () => {
    expect(parseBirthday(35065)).toBe('1996-01-01');
  });
});

describe('excel rows', () => {
  it('reports real row numbers when blank rows exist', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['', 'n', '', 'p'],
      ['', 'Ahmed', '', '01012345678'],
      ['', '', '', ''],
      ['', 'Mona', '', '01098765432']
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'S1');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const parsed = parseExcelData(buf, 't.xlsx');
    expect(parsed.rows.map((r) => r.rowNumber)).toEqual([2, 4]);
    expect(parsed.totalRows).toBe(2);
  });
});

describe('merge by secondary phone', () => {
  it('does not create a duplicate when a row matches an existing secondary number', () => {
    const existing: Contact[] = [{ ...mk('+201000000001', 'A', 123), phones: ['+201000000001', '+201000000002'] }];
    const rows = [{ rowNumber: 2, name: 'A2', phones: ['+201000000002'], invalidPhones: [] }];
    const { updatedContacts } = mergeContacts(existing, rows, 'f2', 'x.xlsx', []);
    expect(updatedContacts).toHaveLength(1);
    expect(updatedContacts[0].id).toBe('+201000000001');
    expect(updatedContacts[0].lastContactAt).toBe(123);
  });
});

describe('next in queue', () => {
  const now = new Date(2026, 10, 28, 15, 0).getTime();
  it('goes to the following contact when current was not visited today', () => {
    const cs = [mk('1', 'ا', null), mk('2', 'ب', null)];
    expect(getNextContactId(cs, '1', now)).toBe('2');
  });
  it('goes to the queue head when current was just visited', () => {
    const cs = [mk('1', 'ا', now), mk('2', 'ب', null), mk('3', 'ج', null)];
    expect(getNextContactId(cs, '1', now)).toBe('2');
  });
  it('returns null when nobody else', () => {
    expect(getNextContactId([mk('1', 'ا', now)], '1', now)).toBeNull();
  });
});
