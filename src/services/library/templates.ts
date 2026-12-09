import type { Floor, Shelf, Subject } from '@/lib/types';

export type TemplateId = 'school' | 'college' | 'research' | 'empty';

export interface Template {
  id: TemplateId;
  name: string;
  description: string;
  floors: Array<{ name: string; subjects: string[] }>;
}

/** First-run starting points. Every name can be changed afterwards. */
export const TEMPLATES: Template[] = [
  {
    id: 'school',
    name: 'School',
    description: 'A floor for each group of subjects.',
    floors: [
      { name: 'Sciences', subjects: ['Physics', 'Chemistry', 'Biology', 'Maths'] },
      { name: 'Languages', subjects: ['English', 'Hindi'] },
      { name: 'Social studies', subjects: ['History', 'Geography', 'Economics'] },
    ],
  },
  {
    id: 'college',
    name: 'College',
    description: 'A floor for each semester, plus placement prep.',
    floors: [
      { name: 'Semester 5', subjects: ['Operating Systems', 'Computer Networks', 'Databases', 'Machine Learning'] },
      { name: 'Semester 4', subjects: ['Algorithms', 'Theory of Computation', 'Computer Architecture'] },
      { name: 'Placement prep', subjects: ['Data Structures', 'System Design', 'Aptitude'] },
    ],
  },
  {
    id: 'research',
    name: 'Research',
    description: 'Papers, your thesis and a reading list.',
    floors: [
      { name: 'Papers', subjects: ['To read', 'Reading', 'Cited'] },
      { name: 'Thesis', subjects: ['Background', 'Methods', 'Results'] },
      { name: 'Reading list', subjects: ['Books'] },
    ],
  },
  {
    id: 'empty',
    name: 'Start empty',
    description: 'One floor called General. Add the rest yourself.',
    floors: [{ name: 'General', subjects: ['General'] }],
  },
];

export interface LibraryStructure {
  floors: Floor[];
  subjects: Subject[];
  shelves: Shelf[];
}

/** Builds floors, subjects and one shelf per subject, appended after any existing floors. */
export function buildTemplate(
  id: TemplateId,
  {
    firstFloorOrder = 0,
    now = Date.now(),
    newId = (): string => crypto.randomUUID(),
  }: { firstFloorOrder?: number; now?: number; newId?: () => string } = {},
): LibraryStructure {
  const template = TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error(`Unknown template: ${id}`);
  const result: LibraryStructure = { floors: [], subjects: [], shelves: [] };
  template.floors.forEach((f, fi) => {
    const floor: Floor = { id: newId(), name: f.name, order: firstFloorOrder + fi, createdAt: now };
    result.floors.push(floor);
    f.subjects.forEach((name, si) => {
      const subject: Subject = { id: newId(), floorId: floor.id, name, order: si, createdAt: now };
      result.subjects.push(subject);
      result.shelves.push({ id: newId(), subjectId: subject.id, name: 'Shelf 1', order: 0, createdAt: now });
    });
  });
  return result;
}
