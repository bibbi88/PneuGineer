import { ACTUATOR_ENTRIES } from './actuators';
import { BASICS_ENTRIES } from './basics';
import { ACTUATOR_DETAILS } from './details/actuators';
import { BASICS_DETAILS, GLOSSARY_ENTRY, STUDY_ENTRIES } from './details/basics';
import { ELECTRICAL_DETAILS } from './details/electrical';
import { LOGIC_AND_FLOW_DETAILS } from './details/logicAndFlow';
import { VALVE_DETAILS } from './details/valves';
import { ELECTRICAL_ENTRIES } from './electrical';
import { LOGIC_AND_FLOW_ENTRIES } from './logicAndFlow';
import type { GuideDetails, GuideEntry, GuideSection } from './types';
import { VALVE_ENTRIES } from './valves';

export type { GuideEntry, GuideSection, GuideSymbol, GuideVariant } from './types';

/** Every page of the component guide, in the order the list shows them. */
export const GUIDE_ENTRIES: GuideEntry[] = [
  ...BASICS_ENTRIES,
  ...STUDY_ENTRIES,
  GLOSSARY_ENTRY,
  ...ACTUATOR_ENTRIES,
  ...VALVE_ENTRIES,
  ...LOGIC_AND_FLOW_ENTRIES,
  ...ELECTRICAL_ENTRIES,
];

/** What the in-depth reading adds, by page id. The glossary is the same in both. */
export const GUIDE_DETAILS: Readonly<Record<string, GuideDetails>> = {
  ...BASICS_DETAILS,
  ...ACTUATOR_DETAILS,
  ...VALVE_DETAILS,
  ...LOGIC_AND_FLOW_DETAILS,
  ...ELECTRICAL_DETAILS,
};

/** How much of a page is shown. */
export type GuideDepth = 'intro' | 'deep';

/** The page's sections in reading order: the introduction's, and in depth each one's further
 * explanation right after it, with the rest at the end. */
export function guideSections(entry: GuideEntry, depth: GuideDepth): GuideSection[] {
  const extra = depth === 'deep' ? (GUIDE_DETAILS[entry.id]?.sections ?? []) : [];
  return [
    ...entry.sections.flatMap((s) => [s, ...extra.filter((d) => d.follows === s.heading)]),
    ...extra.filter((d) => d.follows === undefined),
  ];
}

/** Where the texts come from - shown at the foot of the guide. */
export const GUIDE_CREDIT =
  'Texts written by Claude, an AI by Anthropic. They explain the principles and how PneuGineer ' +
  'simulates them, and may contain mistakes. For real installations, follow the standards and ' +
  'the manufacturer’s data.';

export function guideEntry(id: string): GuideEntry | undefined {
  return GUIDE_ENTRIES.find((e) => e.id === id);
}

/** The page about components of `type`, if there is one. */
export function guideEntryForType(type: string): GuideEntry | undefined {
  return GUIDE_ENTRIES.find((e) => e.types.includes(type));
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textOf).join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join(' ');
  return '';
}

const searchText = new Map<GuideEntry, { names: string; intro: string; deep: string }>();

/** The pages matching every word of `query` in the text shown at `depth`: those with it in their
 * title or keywords first, then those that only mention it. */
export function searchGuide(query: string, depth: GuideDepth = 'intro'): GuideEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return GUIDE_ENTRIES;
  const byName: GuideEntry[] = [];
  const byText: GuideEntry[] = [];
  for (const entry of GUIDE_ENTRIES) {
    let text = searchText.get(entry);
    if (!text) {
      const intro = textOf(entry).replaceAll('**', '').toLowerCase();
      const more = textOf(GUIDE_DETAILS[entry.id]).replaceAll('**', '').toLowerCase();
      text = {
        names: textOf([entry.title, entry.keywords, entry.category]).toLowerCase(),
        intro,
        deep: `${intro} ${more}`,
      };
      searchText.set(entry, text);
    }
    const all = text[depth];
    if (words.every((w) => text.names.includes(w))) byName.push(entry);
    else if (words.every((w) => all.includes(w))) byText.push(entry);
  }
  return [...byName, ...byText];
}
