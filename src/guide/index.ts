import { ACTUATOR_ENTRIES } from './actuators';
import { BASICS_ENTRIES } from './basics';
import { ELECTRICAL_ENTRIES } from './electrical';
import { LOGIC_AND_FLOW_ENTRIES } from './logicAndFlow';
import type { GuideEntry } from './types';
import { VALVE_ENTRIES } from './valves';

export type { GuideEntry, GuideSection, GuideSymbol, GuideVariant } from './types';

/** Every page of the component guide, in the order the list shows them. */
export const GUIDE_ENTRIES: GuideEntry[] = [
  ...BASICS_ENTRIES,
  ...ACTUATOR_ENTRIES,
  ...VALVE_ENTRIES,
  ...LOGIC_AND_FLOW_ENTRIES,
  ...ELECTRICAL_ENTRIES,
];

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

const searchText = new Map<GuideEntry, { names: string; all: string }>();

/** The pages matching every word of `query`: those with it in their title or keywords first,
 * then those that only mention it. */
export function searchGuide(query: string): GuideEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return GUIDE_ENTRIES;
  const byName: GuideEntry[] = [];
  const byText: GuideEntry[] = [];
  for (const entry of GUIDE_ENTRIES) {
    let text = searchText.get(entry);
    if (!text) {
      text = {
        names: textOf([entry.title, entry.keywords, entry.category]).toLowerCase(),
        all: textOf(entry).replaceAll('**', '').toLowerCase(),
      };
      searchText.set(entry, text);
    }
    const { names, all } = text;
    if (words.every((w) => names.includes(w))) byName.push(entry);
    else if (words.every((w) => all.includes(w))) byText.push(entry);
  }
  return [...byName, ...byText];
}
