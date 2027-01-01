import type { DiagramConfig } from '../app/diagrams';
import type { Revisions } from '../app/drawingInfo';
import type { BomSettings, HoseInfo } from '../bom/partInfo';
import type { ComponentId, PortKey, WireGuide } from '../core/types';

export const CURRENT_SCHEMA_VERSION = 1;

export interface ComponentSnapshot {
  id: ComponentId;
  type: string;
  x: number;
  y: number;
  /** Rotation in degrees (0, 90, 180 or 270 - see interaction/componentContextMenu.ts), applied
   * as a CSS transform on the component's own element rather than through its `data` snapshot -
   * optional/omitted for the common unrotated case, and for anything saved before this field
   * existed (loadProject treats a missing value as 0). */
  rot?: number;
  mirror?: boolean;
  data: Record<string, unknown>;
}

export interface ConnectionSnapshot {
  from: { id: ComponentId; port: PortKey };
  to: { id: ComponentId; port: PortKey };
  guides: WireGuide[];
  stubStartLen: number | null;
  stubEndLen: number | null;
  dashed?: boolean;
  /** A control line kept solid (see wires/controlLines.ts). */
  solid?: boolean;
  hose?: HoseInfo;
}

/** Title-block fields alongside the project name (see AppState's own projectAuthor/etc. doc) -
 * all optional so a file saved before this existed still loads (each just reads back as ''). */
export interface ProjectMeta {
  author?: string;
  checkedBy?: string;
  company?: string;
  /** ISO yyyy-mm-dd, or omitted. */
  date?: string;
}

/** The optional print-sheet guide (see ui/pageFrame.ts) - `x`/`y` are the world-space center of
 * the frame, recomputed around the current diagram whenever `size` is set to an actual sheet
 * (see interaction/zoomToFit.ts's own content-bounds approach for the same idea), then left fixed
 * from then on rather than following the diagram around like a camera would. */
export interface PageFrame {
  size: 'none' | 'a4' | 'a3';
  x: number;
  y: number;
}

/** How the simulation treats air - see AppState.simulationMode. Omitted (a project saved before
 * the choice existed) means 'flow', the default. */
export interface SimulationSettings {
  mode: 'logic' | 'flow';
}

export interface ProjectFileV1 {
  schemaVersion: 1;
  name: string;
  meta?: ProjectMeta;
  pageFrame?: PageFrame;
  simulation?: SimulationSettings;
  /** Line jumps where unconnected wires cross (AppState.lineJumps). Omitted: on. */
  lineJumps?: boolean;
  /** The bill of materials' settings and own rows. Omitted: never used. */
  bom?: BomSettings;
  /** The drawing's revisions. Omitted: none. */
  revisions?: Revisions;
  /** The logo beside the title block: a picture as a data URL. Omitted: PneuGineer's. */
  logo?: string;
  /** No logo there. */
  hideLogo?: boolean;
  /** A random per-browser ID (see app/deviceId.ts) - not shown anywhere in the app's own UI, just
   * carried in the saved file itself. `os` (origin) is stamped on this project's very first save
   * and frozen from then on; `LS` (last saved) is overwritten each time it's saved to a file.
   * Comparing the two is a weak trace for flagging a redistributed file (a different id in `LS`
   * than in `os` means some other browser has since resaved it), not real access control - and
   * since this is plain JSON, anyone who opens the file can read it. */
  os?: string;
  LS?: string;
  /** Unix timestamps, in seconds: when the project was created, and when it was last saved to a
   * file. A project from before these existed has no `ct`, and doesn't get one. */
  ct?: number;
  lst?: number;
  /** Older names of `os` and `LS`, still read from files saved before the rename. */
  origin?: string;
  lastSaved?: string;
  comps: ComponentSnapshot[];
  conns: ConnectionSnapshot[];
  /** The diagrams of recorded runs (app/diagrams.ts), referring to `comps` by id. */
  diagrams?: DiagramConfig[];
}
