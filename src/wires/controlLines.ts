import type { Connection, ConnectionEndpoint } from '../core/types';
import { appState } from '../app/AppState';
import { JUNCTION_TYPE } from '../components/junction';

/** The port numbers of a valve's control ports: its pilots, and an external pilot's supply. */
const CONTROL_PORTS = new Set(['10', '12', '14', 'X']);

/** The components a signal just passes through, and where it leaves them for a wire on `port`. */
const OUTLET: Record<string, (port: string) => string | null> = {
  andValve: (port) => (port === 'OUT' ? null : 'OUT'),
  orValve: (port) => (port === 'OUT' ? null : 'OUT'),
  quickExhaustValve: (port) => (port === '1' ? '2' : null),
  // Either way round.
  throttleValve: otherEnd,
  oneWayFlowControlValve: otherEnd,
  checkValve: otherEnd,
  pressureReducingValve: otherEnd,
  flowMeter: otherEnd,
};

function otherEnd(port: string): string {
  return port === 'IN' ? 'OUT' : 'IN';
}

/**
 * The wires that are control lines, which ISO 1219-1 draws dashed: those into a valve's control
 * port, and those whose air goes on - through junctions, AND/OR valves, flow controls and the
 * like - to nothing but control ports.
 */
export function controlLines(connections: Connection[] = appState.connections): Set<Connection> {
  const found = new Set<Connection>();
  const isControlPort = (e: ConnectionEndpoint): boolean =>
    CONTROL_PORTS.has(e.port) && !appState.findComponent(e.id)?.ports[e.port]?.electrical;
  const wiresOn = (id: number, port: string): Connection[] =>
    connections.filter((c) => [c.from, c.to].some((e) => e.id === id && e.port === port));

  /** The wires the air in `c` goes on into at its end `e`. */
  const onward = (c: Connection, e: ConnectionEndpoint): Connection[] => {
    const type = appState.findComponent(e.id)?.type ?? '';
    if (type === JUNCTION_TYPE) return wiresOn(e.id, e.port).filter((o) => o !== c);
    const outlet = OUTLET[type]?.(e.port);
    return outlet ? wiresOn(e.id, outlet) : [];
  };

  for (const c of connections) if (isControlPort(c.from) || isControlPort(c.to)) found.add(c);
  // Back towards the signals' sources, until nothing more follows.
  for (let grew = found.size > 0; grew;) {
    grew = false;
    for (const c of connections) {
      if (found.has(c)) continue;
      const feeds = [c.from, c.to].some((e) => {
        const next = onward(c, e);
        return next.length > 0 && next.every((o) => found.has(o));
      });
      if (feeds) {
        found.add(c);
        grew = true;
      }
    }
  }
  return found;
}
