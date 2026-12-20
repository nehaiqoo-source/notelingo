import type { TemplateId, TemplatePack } from './types';

export const TEMPLATES: Record<TemplateId, TemplatePack> = {
  auto: {
    id: 'auto',
    label: 'Auto',
    description: 'Let the app choose the most useful document type from what was said.',
    planGuidance:
      'Choose the most useful document type based on the content intent: meeting → Meeting minutes; lecture → Lecture notes; interview → Interview summary; call → Call summary or Email/message draft; idea → structured idea brief; note → clean organized notes.',
    writeGuidance:
      'Follow the plan and pick the cleanest markdown structure for the chosen document type. Use headings, short paragraphs and bullets so the document is immediately usable.',
  },
  meeting: {
    id: 'meeting',
    label: 'Meeting minutes',
    description: 'Attendees, topics discussed, decisions and action items.',
    planGuidance:
      'Plan Meeting minutes with sections for attendees, topics discussed, key discussion points, decisions, action items (task, owner, due) and open questions. Include only people and items that appear in the transcript.',
    writeGuidance:
      'Write professional meeting minutes: a title with date only if stated, attendees list, agenda/topics, concise discussion points, a Decisions section, an Action items section listing task, owner and due (use TBD when unknown), and Open questions.',
  },
  actions: {
    id: 'actions',
    label: 'Action items',
    description: 'Just the tasks, owners and deadlines, ready to paste into a tracker.',
    planGuidance:
      'Plan a short action-items list: a one-line context, then every action item with its task, owner and due date. Owner and due must come from the transcript; leave them null when not stated.',
    writeGuidance:
      'Write a concise action-items document: a one-line context sentence, then a markdown checklist or table of every action item with task, owner and due (use TBD when unknown). No long prose.',
  },
  lecture: {
    id: 'lecture',
    label: 'Lecture notes',
    description: 'Structured study notes with definitions, key takeaways and revision questions.',
    planGuidance:
      'Plan structured lecture/study notes: topic headings in a logical learning order, key definitions, main concepts with examples, key takeaways and revision questions.',
    writeGuidance:
      'Write clean study notes in markdown: clear topic headings, definitions in bold, bullet points for concepts, examples called out, a Key takeaways section and a short list of revision questions.',
  },
  interview: {
    id: 'interview',
    label: 'Interview summary',
    description: 'Candidate or speaker overview, Q&A highlights, strengths, concerns and next steps.',
    planGuidance:
      'Plan an interview summary: overview of who was interviewed (if stated), main topics explored, question-and-answer highlights, strengths, concerns or open points, and recommended next steps.',
    writeGuidance:
      'Write a structured interview summary in markdown: Overview, Highlights (grouped by topic with short Q&A bullets), Strengths, Concerns / open points, and Next steps. Stay strictly grounded in what was said.',
  },
  email: {
    id: 'email',
    label: 'Email draft',
    description: 'A ready-to-send email or message with subject line and clear next step.',
    planGuidance:
      'Plan a ready-to-send email or message: subject line, recipient/audience, the core message in a few points, the clear ask or next step, and any dates or owners mentioned.',
    writeGuidance:
      'Write a ready-to-send email in markdown starting with a "Subject:" line, then a short greeting, concise body paragraphs or bullets, a clear ask or next step, and a sign-off placeholder like [Your name]. Keep it friendly and professional; do not invent facts.',
  },
  clean: {
    id: 'clean',
    label: 'Clean notes',
    description: 'Cleaned-up, organized notes of everything that was said.',
    planGuidance:
      'Plan clean, organized notes: group the transcript by topic headings in the order they were discussed, with concise bullet points under each heading and a short summary at the top.',
    writeGuidance:
      'Write clean organized notes in markdown: a short summary paragraph, then topic headings with crisp bullets that remove filler words while keeping every fact, number and name accurate.',
  },
};

export const TEMPLATE_LIST: TemplatePack[] = [
  TEMPLATES.auto,
  TEMPLATES.meeting,
  TEMPLATES.actions,
  TEMPLATES.lecture,
  TEMPLATES.interview,
  TEMPLATES.email,
  TEMPLATES.clean,
];

export function getTemplate(id: TemplateId): TemplatePack {
  return TEMPLATES[id] ?? TEMPLATES.auto;
}
