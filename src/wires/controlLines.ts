import type { Connection, ConnectionEndpoint } from '../core/types';
import { appState } from '../app/AppState';
import { JUNCTION_TYPE } from '../components/junction';

/** The port numbers of a valve's control ports: its pilots, and an external pilot's supply. */
const CONTROL_PORTS = new Set(['10', '12', '14', 'X']);

const sameEnd = (c: Connection, id: number): boolean => c.from.id === id || c.to.id === id;

/**
 * The wires that are control lines, which ISO 1219-1 draws dashed: those into a valve's control
 * port, and those feeding a junction that goes on to nothing but control ports.
 */
export function controlLines(connections: Connection[] = appState.connections): Set<Connection> {
  const found = new Set<Connection>();
  const isJunction = (e: ConnectionEndpoint): boolean =>
    appState.findComponent(e.id)?.type === JUNCTION_TYPE;
  const isControlPort = (e: ConnectionEndpoint): boolean =>
    CONTROL_PORTS.has(e.port) && !appState.findComponent(e.id)?.ports[e.port]?.electrical;

  for (const c of connections) if (isControlPort(c.from) || isControlPort(c.to)) found.add(c);
  // Outward through the junctions, until nothing more follows.
  for (let grew = found.size > 0; grew;) {
    grew = false;
    for (const c of connections) {
      if (found.has(c)) continue;
      const feeds = [c.from, c.to].some((e) => {
        if (!isJunction(e)) return false;
        const others = connections.filter((o) => o !== c && sameEnd(o, e.id));
        return others.length > 0 && others.every((o) => found.has(o));
      });
      if (feeds) {
        found.add(c);
        grew = true;
      }
    }
  }
  return found;
}
