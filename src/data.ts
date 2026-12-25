// Copy, seed data and list definitions for JustAnEmpire. Start here to rename
// the app or change the sample study load.

import type { DateBucket, RepeatUnit } from './lib/dates'
import type { DeckSource } from './lib/flashcards'

export const APP_NAME = 'JustAnEmpire'
export const APP_TAGLINE = 'Your study empire, in one calm place.'

export const STORAGE_KEY = 'jae:state:v1'
/** Older Tasky storage key; read once and migrated into STORAGE_KEY. */
export const LEGACY_STORAGE_KEY = 'tasky:v2'

export type SmartListId = 'inbox' | 'today' | 'upcoming' | 'starred' | 'completed'

/** Brand tones. Names are kept from the original app so stored data migrates cleanly. */
export type Tone = 'inbox' | 'today' | 'upcoming' | 'starred' | 'teal' | 'rose' | 'green' | 'slate'

export type Source = 'manual' | 'canvas' | 'google-calendar'

export type Priority = 0 | 1 | 2 | 3

/** Copy for an empty view: `title` + `body`, and a variant for "you finished everything". */
export type EmptyCopy = { title: string; body: string; doneTitle: string; doneBody: string }

export const SMART_LISTS: { id: SmartListId; name: string; tone: Tone; empty: EmptyCopy }[] = [
  {
    id: 'inbox',
    name: 'Inbox',
    tone: 'inbox',
    empty: {
      title: 'Inbox zero',
      body: 'Nothing waiting here. Capture a reading, a task, or a reminder above.',
      doneTitle: 'All done',
      doneBody: 'Every task in your inbox is finished. Enjoy the clear desk.',
    },
  },
  {
    id: 'today',
    name: 'Today',
    tone: 'today',
    empty: {
      title: 'A clear day',
      body: 'Nothing is due today. Add a task above or pull one forward from Upcoming.',
      doneTitle: 'Done for today',
      doneBody: 'You finished everything due today. Close the laptop and take the win.',
    },
  },
  {
    id: 'upcoming',
    name: 'Upcoming',
    tone: 'upcoming',
    empty: {
      title: 'Nothing ahead',
      body: 'Assignments and events with a future due date gather here.',
      doneTitle: 'All caught up',
      doneBody: 'Everything coming up is already finished. Pip is impressed.',
    },
  },
  {
    id: 'starred',
    name: 'Starred',
    tone: 'starred',
    empty: {
      title: 'No stars yet',
      body: 'Star an assignment or reminder to keep it close at hand.',
      doneTitle: 'Stars all done',
      doneBody: 'Every starred task is finished. Strong work.',
    },
  },
  {
    id: 'completed',
    name: 'Completed',
    tone: 'green',
    empty: {
      title: 'Nothing completed yet',
      body: 'Tick a task and it lands here, grouped by the day you finished it.',
      doneTitle: 'Nothing completed yet',
      doneBody: 'Tick a task and it lands here.',
    },
  },
]

export const LIST_EMPTY: EmptyCopy = {
  title: 'A fresh list',
  body: 'Add the first task above, or drag one here from another course or list.',
  doneTitle: 'List complete',
  doneBody: 'Every task in this list is done. Nicely handled.',
}

/** Colours a new user list cycles through (also the tag colours). */
export const LIST_TONES: Tone[] = ['inbox', 'today', 'teal', 'starred', 'rose', 'upcoming', 'green', 'slate']

/** Icons a list can wear; keys map to lucide icons in src/app/listIcons.ts. */
export const LIST_ICON_IDS = [
  'list',
  'briefcase',
  'home',
  'cart',
  'plane',
  'heart',
  'book',
  'dumbbell',
  'code',
  'music',
  'gift',
  'leaf',
] as const
export type ListIconId = (typeof LIST_ICON_IDS)[number]

export const PRIORITIES: { id: Priority; label: string; short: string }[] = [
  { id: 0, label: 'None', short: 'None' },
  { id: 1, label: 'Low priority', short: 'Low' },
  { id: 2, label: 'Medium priority', short: 'Med' },
  { id: 3, label: 'High priority', short: 'High' },
]

export const DATE_FILTERS: { id: Exclude<DateBucket, 'overdue'>; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'week', label: 'Next 7 Days' },
  { id: 'later', label: 'Later' },
  { id: 'none', label: 'No Date' },
]

export const GROUP_LABELS: Record<DateBucket, string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'Next 7 Days',
  later: 'Later',
  none: 'No Date',
}

export const COPY = {
  searchPlaceholder: 'Search tasks…',
  addPlaceholder: 'Add a task…',
  smartListsHeading: 'Study',
  listsHeading: 'Courses & lists',
  listsEmpty: 'No courses yet. Connect Canvas or add a list with +.',
  newListPlaceholder: 'Course or list name',
  searchTitle: 'Search',
  noResults: 'No tasks match',
  completed: 'Completed',
  notesPlaceholder: 'Add notes, links, or next steps...',
  deleteListConfirm: 'Tasks in this list move to the Inbox.',
  subtaskPlaceholder: 'Add a next step...',
  palettePlaceholderText: 'Jump to a course, task, or action...',
  clearCompletedConfirm: 'Completed tasks are deleted. You can undo right after.',
  importHelp: 'Import replaces everything with the contents of a JustAnEmpire JSON export.',
  quickAddHint: 'Tip: type #tag or !high while adding a task.',
}

export type SeedList = { id: string; name: string; tone: Tone; icon: ListIconId }
export type SeedTag = { id: string; name: string; tone: Tone }

export const SEED_LISTS: SeedList[] = [
  { id: 'psych-101', name: 'Intro to Psychology', tone: 'starred', icon: 'book' },
  { id: 'calc-2', name: 'Calculus II', tone: 'today', icon: 'list' },
  { id: 'bio-150', name: 'Cell Biology', tone: 'teal', icon: 'leaf' },
  { id: 'hist-210', name: 'Modern World History', tone: 'upcoming', icon: 'book' },
  { id: 'personal', name: 'Personal', tone: 'slate', icon: 'briefcase' },
  { id: 'google-calendar', name: 'Google Calendar', tone: 'upcoming', icon: 'list' },
]

export const SEED_TAGS: SeedTag[] = [
  { id: 'tag-exam', name: 'exam', tone: 'today' },
  { id: 'tag-lab', name: 'lab', tone: 'teal' },
  { id: 'tag-essay', name: 'essay', tone: 'upcoming' },
  { id: 'tag-reading', name: 'reading', tone: 'starred' },
]

export type SeedTask = {
  id?: string
  title: string
  notes: string
  starred?: boolean
  /** Due date as an offset in days from today. `null` or omitted means no date. */
  dueOffset?: number | null
  dueTime?: string | null
  listId?: string | null
  priority?: Priority
  /** Tag names, mapped to SEED_TAGS when the seed state is built. */
  tags?: string[]
  subtasks?: { title: string; done?: boolean }[]
  repeat?: { every: number; unit: RepeatUnit } | null
  source?: Source
  externalId?: string | null
  url?: string | null
  calendarEventId?: string | null
  estimatedMinutes?: number | null
  done?: boolean
  completedOffset?: number | null
}

export const SEED_TASKS: SeedTask[] = [
  {
    id: 'seed-quiz-4',
    title: 'Quiz 4: Integration by parts',
    notes: 'Timed 30-minute quiz. Bring your formula sheet and a graphing calculator.',
    dueOffset: -1,
    dueTime: '23:59',
    listId: 'calc-2',
    priority: 3,
    tags: ['exam'],
    source: 'canvas',
    externalId: 'demo:canvas:quiz-4',
    url: 'https://canvas.instructure.com/courses/1001/assignments/4001',
    estimatedMinutes: 30,
  },
  {
    id: 'seed-study-group',
    title: 'Study group · Calculus II',
    notes: 'Library, Room 204. Bring problem set 6 questions.',
    dueOffset: 0,
    dueTime: '18:30',
    listId: 'google-calendar',
    source: 'google-calendar',
    externalId: 'demo:gcal:study-group',
    calendarEventId: 'demo-event-study-group',
    url: 'https://calendar.google.com/',
    estimatedMinutes: 60,
  },
  {
    id: 'seed-ps6',
    title: 'Problem set 6: Series & convergence',
    notes: 'Show all work for the ratio and root tests. Submit a single PDF on Canvas.',
    starred: true,
    dueOffset: 0,
    dueTime: '23:59',
    listId: 'calc-2',
    priority: 3,
    subtasks: [
      { title: 'Review ratio and root tests', done: true },
      { title: 'Finish problems 4–7' },
      { title: 'Check answers with study group' },
    ],
    source: 'canvas',
    externalId: 'demo:canvas:ps6',
    url: 'https://canvas.instructure.com/courses/1001/assignments/4002',
    estimatedMinutes: 75,
  },
  {
    id: 'seed-lab-report',
    title: 'Lab report: Osmosis and tonicity',
    notes: 'Include the potato-core data table, a graph of mass change, and one source of error.',
    dueOffset: 1,
    dueTime: '17:00',
    listId: 'bio-150',
    priority: 2,
    tags: ['lab', 'essay'],
    subtasks: [
      { title: 'Build the results graph', done: true },
      { title: 'Write the discussion section' },
      { title: 'Format references in APA' },
    ],
    source: 'canvas',
    externalId: 'demo:canvas:lab-report',
    url: 'https://canvas.instructure.com/courses/1002/assignments/4010',
    estimatedMinutes: 90,
  },
  {
    id: 'seed-psych-response',
    title: 'Reading response: Memory and forgetting',
    notes: 'One page on the encoding-specificity principle. Use two examples from the chapter.',
    dueOffset: 2,
    dueTime: '23:59',
    listId: 'psych-101',
    priority: 1,
    tags: ['reading', 'essay'],
    source: 'canvas',
    externalId: 'demo:canvas:memory-response',
    url: 'https://canvas.instructure.com/courses/1000/assignments/4005',
    estimatedMinutes: 45,
  },
  {
    id: 'seed-advisor',
    title: 'Advisor check-in',
    notes: 'Zoom link is in the calendar invite. Bring your spring course plan.',
    dueOffset: 2,
    dueTime: '11:00',
    listId: 'google-calendar',
    source: 'google-calendar',
    externalId: 'demo:gcal:advisor',
    calendarEventId: 'demo-event-advisor',
    url: 'https://calendar.google.com/',
    estimatedMinutes: 30,
  },
  {
    id: 'seed-history-response',
    title: 'Reading response: Decolonization after 1945',
    notes: 'Focus on one case study from the assigned chapters. Cite two primary sources.',
    dueOffset: 3,
    dueTime: '23:59',
    listId: 'hist-210',
    priority: 1,
    tags: ['reading', 'essay'],
    source: 'canvas',
    externalId: 'demo:canvas:decolonization',
    url: 'https://canvas.instructure.com/courses/1003/assignments/4018',
    estimatedMinutes: 50,
  },
  {
    id: 'seed-internship',
    title: 'Draft internship application',
    notes: 'Update the résumé bullet points, then adapt the cover letter for the research assistant role.',
    dueOffset: 4,
    dueTime: '17:00',
    listId: 'personal',
    priority: 2,
    subtasks: [
      { title: 'Update résumé bullets' },
      { title: 'Draft cover letter' },
    ],
    estimatedMinutes: 60,
  },
  {
    id: 'seed-neuro',
    title: 'Review lecture notes: Neurotransmitters',
    notes: 'Make a one-page comparison table for the next lecture quiz.',
    dueOffset: 5,
    dueTime: null,
    listId: 'psych-101',
    estimatedMinutes: 25,
  },
  {
    id: 'seed-midterm-2',
    title: 'Midterm 2 review packet',
    notes: 'Work through the practice exam under timed conditions. Mark every missed question.',
    dueOffset: 6,
    dueTime: '09:00',
    listId: 'calc-2',
    priority: 2,
    tags: ['exam'],
    subtasks: [
      { title: 'Complete practice exam' },
      { title: 'Redo missed questions' },
      { title: 'Make a one-page formula sheet' },
    ],
    source: 'canvas',
    externalId: 'demo:canvas:midterm-2',
    url: 'https://canvas.instructure.com/courses/1001/assignments/4030',
    estimatedMinutes: 120,
  },
  {
    id: 'seed-study-room',
    title: 'Book a quiet study room for finals',
    notes: 'Library third floor. Two-hour block on the Thursday before finals.',
    dueOffset: 8,
    dueTime: null,
    listId: 'personal',
  },
  {
    id: 'seed-ch5-quiz',
    title: 'Chapter 5 reading quiz',
    notes: 'Scored 9/10. Review question 6 before the midterm.',
    dueOffset: -2,
    dueTime: '23:59',
    listId: 'psych-101',
    tags: ['reading'],
    source: 'canvas',
    externalId: 'demo:canvas:ch5-quiz',
    url: 'https://canvas.instructure.com/courses/1000/assignments/3990',
    done: true,
    completedOffset: -1,
  },
]

// ---------------------------------------------------------------------------
// Sample flashcard decks. Real decks come from Anki, Quizlet, and Knowt.
// ---------------------------------------------------------------------------

export type SeedDeck = {
  id: string
  name: string
  source: DeckSource
  cards: { front: string; back: string }[]
}

export const SEED_DECKS: SeedDeck[] = [
  {
    id: 'seed-deck-calc',
    name: 'Calculus II · Core formulas',
    source: 'manual',
    cards: [
      { front: 'Derivative of sin x', back: 'cos x' },
      { front: 'Derivative of cos x', back: '−sin x' },
      { front: 'Integration by parts formula', back: '∫u dv = uv − ∫v du' },
      { front: 'Derivative of ln x', back: '1 / x' },
      { front: 'What does the ratio test check?', back: 'Whether a series converges absolutely when lim |aₙ₊₁ / aₙ| < 1.' },
      { front: 'Derivative of tan x', back: 'sec² x' },
    ],
  },
  {
    id: 'seed-deck-psych',
    name: 'Psychology · Memory & forgetting',
    source: 'manual',
    cards: [
      {
        front: 'What is the encoding-specificity principle?',
        back: 'Recall is best when the retrieval context matches the context in which the memory was encoded.',
      },
      { front: 'Who proposed the forgetting curve?', back: 'Hermann Ebbinghaus' },
      { front: 'What is proactive interference?', back: 'Older memories make it harder to learn new information.' },
      { front: 'What is retroactive interference?', back: 'New information makes it harder to recall older memories.' },
      { front: 'What is the spacing effect?', back: 'Learning is better when study sessions are spread out over time instead of crammed.' },
      { front: 'What is chunking?', back: 'Grouping separate items into larger meaningful units to hold more in working memory.' },
    ],
  },
]
