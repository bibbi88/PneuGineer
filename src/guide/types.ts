/**
 * The component guide's content model (ui/componentGuide.ts shows it). Text may mark words bold
 * with **double asterisks**; everything else is plain text.
 */

/** A component drawn for the guide: its type, and the settings it is drawn with. */
export interface GuideSymbol {
  type: string;
  state?: Record<string, unknown>;
}

/** One alternative of a setting, drawn beside the others. */
export interface GuideVariant {
  title: string;
  text: string;
  symbol?: GuideSymbol;
}

export interface GuideSection {
  heading: string;
  paragraphs?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
  variants?: GuideVariant[];
  /** Paragraphs that follow what is above, rather than introduce it. */
  after?: string[];
  /** The settings these variants differ in: the one the selected component has is marked. Left
   * out where the pictures aren't settings (a valve's positions). */
  compare?: string[];
}

export interface GuideEntry {
  id: string;
  title: string;
  category: string;
  /** The component types this page is about (the inspector opens the page from one). */
  types: string[];
  /** Other words the search finds it by. */
  keywords?: string[];
  /** What the page's own pictures show; none on the pages about reading symbols and so on. */
  symbol?: GuideSymbol;
  intro: string[];
  ports?: Array<[port: string, use: string]>;
  sections: GuideSection[];
  /** What usually goes wrong, and why. */
  mistakes?: Array<[title: string, text: string]>;
  /** Ids of pages worth reading next. */
  related?: string[];
}
