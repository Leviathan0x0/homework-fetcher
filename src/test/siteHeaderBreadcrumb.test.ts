import { describe, expect, it } from 'vitest';
import { buildCrumbs } from '../components/site-header';
import { ACCOUNT_NAV_GROUP, PORTAL_CONFIG, type AppRole } from '../navigation/navConfig';

describe('header breadcrumbs', () => {
  it('shows Section > Tab on the student home view without portal prefix text', () => {
    expect(buildCrumbs('today', 'student')).toEqual([
      { key: 'section', label: 'Main' },
      { key: 'current', label: 'Today' },
    ]);
  });

  it('keeps the section heading consistently across every view in a group', () => {
    expect(buildCrumbs('recent', 'student')).toEqual([
      { key: 'section', label: 'Library' },
      { key: 'current', label: 'Recent' },
    ]);
    expect(buildCrumbs('all', 'student')).toEqual([
      { key: 'section', label: 'Library' },
      { key: 'current', label: 'Search' },
    ]);
    expect(buildCrumbs('attachments', 'student')).toEqual([
      { key: 'section', label: 'Library' },
      { key: 'current', label: 'Attachments' },
    ]);
    expect(buildCrumbs('completed', 'student')).toEqual([
      { key: 'section', label: 'Library' },
      { key: 'current', label: 'Completed' },
    ]);
    expect(buildCrumbs('circulars', 'student')).toEqual([
      { key: 'section', label: 'School updates' },
      { key: 'current', label: 'Circulars' },
    ]);
    expect(buildCrumbs('calendar', 'student')).toEqual([
      { key: 'section', label: 'Planning' },
      { key: 'current', label: 'Calendar' },
    ]);
    expect(buildCrumbs('exams', 'student')).toEqual([
      { key: 'section', label: 'Planning' },
      { key: 'current', label: 'Exams' },
    ]);
    expect(buildCrumbs('settings', 'student')).toEqual([
      { key: 'section', label: 'Account' },
      { key: 'current', label: 'Settings' },
    ]);
  });

  it('matches every sidebar section and tab label across all roles without portal prefix', () => {
    for (const role of ['student', 'teacher', 'admin'] as AppRole[]) {
      const portal = PORTAL_CONFIG[role];
      for (const group of [...portal.groups, ACCOUNT_NAV_GROUP]) {
        for (const item of group.items) {
          const crumbs = buildCrumbs(item.id, role);
          expect(crumbs).toEqual([
            { key: 'section', label: group.label },
            { key: 'current', label: item.title },
          ]);
        }
      }
    }
  });

  it('never links the current page to itself', () => {
    for (const view of ['today', 'recent', 'attachments', 'settings', 'admin-reports', 'teacher-duties'] as const) {
      const crumbs = buildCrumbs(view, 'student');
      const last = crumbs[crumbs.length - 1];
      expect(last.key).toBe('current');
      expect(last.target).toBeUndefined();
    }
  });

  it('preserves admin and teacher sidebar group names cleanly', () => {
    expect(buildCrumbs('admin-overview', 'admin')).toEqual([
      { key: 'section', label: 'Admin management' },
      { key: 'current', label: 'Overview' },
    ]);
    expect(buildCrumbs('admin-students', 'admin')).toEqual([
      { key: 'section', label: 'Admin management' },
      { key: 'current', label: 'Students' },
    ]);
    expect(buildCrumbs('teacher-overview', 'teacher')).toEqual([
      { key: 'section', label: 'Teaching' },
      { key: 'current', label: 'Overview' },
    ]);
    expect(buildCrumbs('teacher-duties', 'teacher')).toEqual([
      { key: 'section', label: 'Class management' },
      { key: 'current', label: 'Duties' },
    ]);
  });

  it('avoids inventing a student section when a teacher opens messages', () => {
    expect(buildCrumbs('messages', 'teacher')).toEqual([
      { key: 'current', label: 'Messages' },
    ]);
  });

  it('includes a clickable parent view crumb when inside a sub-page (such as Settings detail)', () => {
    expect(buildCrumbs('settings', 'student', 'Appearance')).toEqual([
      { key: 'section', label: 'Account' },
      { key: 'view', label: 'Settings', target: 'settings' },
      { key: 'current', label: 'Appearance' },
    ]);
  });
});
