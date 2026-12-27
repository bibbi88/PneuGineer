import { appState } from '../app/AppState';
import { activeDocumentId } from '../app/documents';
import { listAllSensorLabels } from '../components/shared/sensorPositions';
import { nextFreeSolenoidKeys } from '../components/solenoidValves';
import type { Component } from '../core/types';
import type { GuideDepth, GuideSymbol } from '../guide';
import {
  configurableFor,
  settle,
  TYPE_32,
  type Configurable,
  type GuideConfig,
} from '../guide/configure';
import { swapComponentType } from '../interaction/valveActuatorSwap';
import { applyValveSettings, missingPorts, unwire } from './valveConfigurator';

/**
 * The guide's valve set-ups. A page opened from a valve on the canvas is linked to it: it starts
 * from that valve's settings, follows them, and what is changed in the guide can be applied to
 * the valve. Otherwise each page has a set-up of its own, which touches nothing.
 */

/** The component a set-up is linked to. Undo and a change of type put a new component in the
 * place of the old one, so it is known by where it stands as well as by its id. */
interface Link {
  documentId: string;
  id: number;
  x: number;
  y: number;
  api: Configurable;
  /** Its settings as they are on the canvas, and with the guide's changes. */
  base: GuideConfig;
  cfg: GuideConfig;
}

export interface PendingChanges {
  /** What the component is called on the canvas. */
  name: string;
  /** [setting, value now, new value] */
  rows: Array<[string, string, string]>;
  /** Its connected ports that the change takes away. */
  lostPorts: string[];
}

/** Settings that only decide how the guide draws it. */
const PICTURE_ONLY = new Set(['shown']);

function changedKeys(base: GuideConfig, cfg: GuideConfig): string[] {
  return Object.keys(cfg).filter((k) => !PICTURE_ONLY.has(k) && (cfg[k] ?? '') !== (base[k] ?? ''));
}

/** A setting as the component stores it. */
function stored(key: string, value: string | undefined): unknown {
  if (key === 'normallyOpen' || key === 'offDelay') return value === 'yes';
  if (key === 'startPos' || key === 'delaySec') return Number(value);
  return value ?? '';
}

function sensorNames(): string[] {
  return [...new Set(listAllSensorLabels().map((s) => s.label))];
}

function isWired(comp: Component, port: string): boolean {
  return appState.connections.some(
    (c) =>
      (c.from.id === comp.id && c.from.port === port) ||
      (c.to.id === comp.id && c.to.port === port),
  );
}

export function componentName(comp: Component): string {
  const own = (comp.snapshot() as { customName?: unknown }).customName;
  if (typeof own === 'string' && own.trim()) return own;
  return comp.el.querySelector('.compNameText')?.textContent?.trim() || 'the component';
}

export function createGuideSetups() {
  let link: Link | null = null;
  const own = new Map<string, GuideConfig>();

  function linkedComponent(): Component | null {
    if (!link || link.documentId !== activeDocumentId()) return null;
    const { id, x, y, api } = link;
    const fits = (c: Component): boolean => api.fromComponent(c.type, c.snapshot()) !== null;
    const byId = appState.findComponent(id);
    if (byId && fits(byId)) return byId;
    return appState.components.find((c) => c.x === x && c.y === y && fits(c)) ?? null;
  }

  /** The set-up shown on a page, and whether it is the linked component's. */
  function setup(pageId: string): { api: Configurable; cfg: GuideConfig; linked: boolean } | null {
    const api = configurableFor(pageId);
    if (!api) return null;
    if (link?.api === api) return { api, cfg: link.cfg, linked: true };
    let cfg = own.get(pageId);
    if (!cfg) {
      cfg = settle(api, api.start(pageId));
      own.set(pageId, cfg);
    }
    return { api, cfg, linked: false };
  }

  return {
    linkedComponent,

    /** Links the set-up to `comp`, on whose page `pageId` is; null unlinks. */
    link(comp: Component | null, pageId?: string): void {
      link = null;
      const api = comp && pageId ? configurableFor(pageId) : undefined;
      const from = comp && api?.fromComponent(comp.type, comp.snapshot());
      if (!comp || !api || !from) return;
      const base = settle(api, from, sensorNames());
      const { id, x, y } = comp;
      link = { documentId: activeDocumentId(), id, x, y, api, base, cfg: base };
    },

    /** Takes in what has happened on the canvas. True if a page's set-up may look different. */
    refresh(): boolean {
      if (!link) return false;
      const comp = linkedComponent();
      const from = comp && link.api.fromComponent(comp.type, comp.snapshot());
      if (!comp || !from) {
        // Gone from the canvas: the set-up is only the guide's from now on.
        link = null;
        return true;
      }
      const base = settle(link.api, from, sensorNames());
      const mine = changedKeys(link.base, link.cfg);
      const same = changedKeys(link.base, base).length === 0;
      Object.assign(link, { id: comp.id, x: comp.x, y: comp.y });
      if (same) return false;
      const kept = Object.fromEntries(mine.map((k) => [k, link?.cfg[k] ?? '']));
      link.cfg = settle(
        link.api,
        { ...base, shown: link.cfg.shown ?? 'rest', ...kept },
        sensorNames(),
      );
      link.base = base;
      return true;
    },

    view(pageId: string, depth: GuideDepth) {
      const s = setup(pageId);
      if (!s) return null;
      const comp = s.linked ? linkedComponent() : null;
      return {
        // The port ends are a detail that the introduction leaves out.
        fields: s.api
          .fields(s.cfg, s.linked ? sensorNames() : undefined)
          .filter((f) => depth === 'deep' || !f.key.startsWith('silencer')),
        cfg: s.cfg,
        symbol: s.api.symbol(s.cfg) as GuideSymbol,
        text: s.api.describe(s.cfg, depth),
        linkedTo: comp ? componentName(comp) : null,
      };
    },

    set(pageId: string, key: string, value: string): void {
      const s = setup(pageId);
      if (!s) return;
      let next: GuideConfig = { ...s.cfg, [key]: value };
      if (s.linked && link) {
        // As in the inspector: a new solenoid gets a coil name nobody else uses yet.
        for (const [side, name, other] of [
          ['left', 'key14', 'key12'],
          ['right', 'key12', 'key14'],
        ] as const) {
          if (next[side] !== 'solenoid' || next[name]) continue;
          const free = nextFreeSolenoidKeys(2).find((k) => k !== next[other]?.toUpperCase());
          next = { ...next, [name]: free ?? 'Y1' };
        }
        link.cfg = settle(s.api, next, sensorNames());
      } else own.set(pageId, settle(s.api, next));
    },

    /** What the guide has changed on the linked component, not yet applied. */
    pending(): PendingChanges | null {
      const comp = linkedComponent();
      if (!link || !comp) return null;
      const { api, base, cfg } = link;
      const keys = changedKeys(base, cfg);
      const labelOf = (from: GuideConfig, key: string): string | undefined =>
        api
          .fields(from, sensorNames())
          .find((f) => f.key === key)
          ?.options.find(([v]) => v === (from[key] ?? ''))?.[1];
      const rows: PendingChanges['rows'] = [];
      for (const f of api.fields(cfg, sensorNames())) {
        if (!keys.includes(f.key)) continue;
        rows.push([f.label, labelOf(base, f.key) ?? '–', labelOf(cfg, f.key) ?? '–']);
      }
      for (const [side, key, label] of [
        ['left', 'key14', 'Left coil'],
        ['right', 'key12', 'Right coil'],
      ] as const) {
        if (cfg[side] === 'solenoid' && keys.includes(key)) {
          rows.push([label, base[key] || '–', cfg[key] ?? '']);
        }
      }
      if (rows.length === 0) return null;
      const lost = [
        ...(cfg.valve ? missingPorts(cfg) : []),
        ...(cfg.mode && cfg.mode !== 'air' ? ['14'] : []),
        // A fitted exhaust or silencer takes the place of a tube.
        ...['3', '5'].filter((p) => (cfg[`silencer${p}`] ?? 'none') !== 'none'),
      ].filter((p) => isWired(comp, p));
      return {
        name: componentName(comp),
        rows,
        // The air-piloted 3/2 valve's pilot is numbered by what it does.
        lostPorts: lost.map((p) =>
          cfg.mode && p === '14' ? (base.normallyOpen === 'yes' ? '10' : '12') : p,
        ),
      };
    },

    discard(): void {
      if (link) link.cfg = link.base;
    },

    /** Gives the linked component the settings made here, as one undo step. */
    apply(): void {
      const comp = linkedComponent();
      if (!link || !comp) return;
      const { base, cfg } = link;
      const keys = changedKeys(base, cfg);
      if (keys.length === 0) return;
      const settings = (which: string[]): Record<string, unknown> =>
        Object.fromEntries(which.map((k) => [k, stored(k, cfg[k])]));
      let target: Component | null = comp;
      appState.runSuppressed(() => {
        unwire(
          comp,
          ['3', '5'].filter((p) => (cfg[`silencer${p}`] ?? 'none') !== 'none'),
        );
        const portEndsOnly = keys.every((k) => k.startsWith('silencer'));
        if (cfg.valve && !portEndsOnly) {
          const change = settings(keys.filter((k) => k !== 'valve'));
          target = applyValveSettings(comp, change, cfg.valve === '53' ? 3 : 2);
          return;
        }
        let which = keys;
        if (cfg.mode && cfg.mode !== base.mode) {
          target = swapComponentType(comp, TYPE_32[cfg.mode] ?? comp.type);
          // The new valve starts with its own defaults: it needs all of them.
          which = Object.keys(cfg).filter((k) => k !== 'mode' && !PICTURE_ONLY.has(k));
        }
        target?.restore({ ...target.snapshot(), ...settings(which) });
      });
      if (!target) return;
      link.id = target.id;
      const now = link.api.fromComponent(target.type, target.snapshot());
      if (!now) return;
      link.base = settle(link.api, now, sensorNames());
      link.cfg = { ...link.base, shown: cfg.shown ?? 'rest' };
    },
  };
}

export type GuideSetups = ReturnType<typeof createGuideSetups>;
