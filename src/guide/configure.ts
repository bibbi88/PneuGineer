import { configFromLegacy } from '../components/valve52Configurable';
import { config53FromLegacy } from '../ui/valveConfigurator';
import type { GuideDepth, GuideSection, GuideSymbol } from './types';

/**
 * The guide's valve set-up: the choices a valve has, and what is true of exactly the valve they
 * make - which signal does what, what has to be connected, and in depth how each end works and
 * what happens when something fails. The texts are put together from the choices, so they never
 * speak of an alternative that wasn't chosen.
 */

/** The choices made, by setting. */
export type GuideConfig = Record<string, string>;

export interface ConfigField {
  key: string;
  label: string;
  options: Array<[value: string, label: string]>;
}

export interface ConfigDescription {
  title: string;
  intro: string[];
  sections: GuideSection[];
}

export interface Configurable {
  /** What the page starts from when no such valve is selected. */
  start(pageId: string): GuideConfig;
  /** The set-up of a component on the canvas. */
  fromComponent(type: string, snap: Record<string, unknown>): GuideConfig | null;
  /** The choices there are, given those already made. `sensors`: the names of the circuit's
   * sensors, for a roller to be set to one. */
  fields(cfg: GuideConfig, sensors?: string[]): ConfigField[];
  symbol(cfg: GuideConfig): GuideSymbol;
  describe(cfg: GuideConfig, depth: GuideDepth): ConfigDescription;
}

const PORT_ENDS: Array<[string, string]> = [
  ['silencer', 'Exhaust'],
  ['muffler', 'Silencer'],
  ['none', 'Port'],
];

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' && v !== '' ? v : fallback;
}

/** `cfg` with every choice it has no valid value for set to the first there is - after a change
 * that took an alternative away. */
export function settle(c: Configurable, cfg: GuideConfig, sensors?: string[]): GuideConfig {
  let next = { ...cfg };
  // A setting may decide which others there are, so once more over the result.
  for (let i = 0; i < 2; i++) {
    for (const f of c.fields(next, sensors)) {
      if (!f.options.some(([v]) => v === next[f.key])) {
        next = { ...next, [f.key]: f.options[0]?.[0] ?? '' };
      }
    }
  }
  return next;
}

function exhaustRow(port: string, end: string | undefined, from: string): string[] {
  if (end === 'none') {
    return [
      port,
      `An open port. Lead the exhaust from ${from} through a throttle, or leave it open`,
    ];
  }
  return [
    port,
    `Nothing. ${end === 'muffler' ? 'A silencer' : 'A plain exhaust'} is fitted, for the air from ${from}`,
  ];
}

/** Which sensor a roller follows - only where there is a circuit with sensors to choose from. */
function sensorField(
  key: string,
  label: string,
  current: string | undefined,
  sensors: string[] = [],
): ConfigField[] {
  if (sensors.length === 0) return [];
  const names = [...sensors];
  if (current && !names.includes(current)) names.push(current);
  return [
    {
      key,
      label,
      options: [['', '(none)'], ...names.map((n): [string, string] => [n, n])],
    },
  ];
}

// ---------------------------------------------------------------- 5/2 and 5/3

type Side = 'left' | 'right';

const ENDS: Array<[string, string]> = [
  ['air', 'Air pilot'],
  ['solenoid', 'Solenoid'],
  ['button', 'Push button'],
  ['roller', 'Roller'],
];

const PLURAL: Record<string, string> = {
  air: 'two air pilots',
  solenoid: 'two solenoids',
  button: 'two push buttons',
  roller: 'two rollers',
};

const ONE: Record<string, string> = {
  air: 'air pilot',
  solenoid: 'solenoid',
  button: 'push button',
  roller: 'roller',
  spring: 'spring return',
};

const CENTRE: Record<string, { name: string; ports: string; rod: string; text: string }> = {
  closed: {
    name: 'closed centre',
    ports: 'All ports blocked',
    rod: 'Stops where it is',
    text: 'The air is shut in on both sides, so the rod stops where it is. It gives a little, as air can be compressed.',
  },
  exhaust: {
    name: 'exhausted centre',
    ports: '4 → 5, 2 → 3; 1 blocked',
    rod: 'Free, without force',
    text: 'Both sides of the cylinder are emptied. The rod has no force and can be moved by hand. A hanging load falls.',
  },
  pressure: {
    name: 'pressurized centre',
    ports: '1 → 4, 1 → 2; 3 and 5 blocked',
    rod: 'Creeps out',
    text: 'Both sides get the same pressure. The cap side has the larger area, so an ordinary cylinder creeps out with a small force.',
  },
};

function coil(cfg: GuideConfig, side: Side): string {
  return side === 'left' ? str(cfg.key14, 'Y1') : str(cfg.key12, 'Y2');
}
function sensor(cfg: GuideConfig, side: Side): string {
  return side === 'left' ? str(cfg.sensor14, 'A0') : str(cfg.sensor12, 'A1');
}

/** The signal at one end, as the subject of a sentence. */
function signal(cfg: GuideConfig, side: Side): string {
  const port = side === 'left' ? '14' : '12';
  switch (cfg[side]) {
    case 'solenoid':
      return `current in ${coil(cfg, side)}`;
    case 'button':
      return `pressing the ${side} button`;
    case 'roller':
      return `the ${side} roller (${sensor(cfg, side)})`;
    default:
      return `air on ${port}`;
  }
}

/** What an end is in the text: "coil Y1", "port 14"... */
function endThing(cfg: GuideConfig, side: Side): string {
  switch (cfg[side]) {
    case 'solenoid':
      return `the coil ${coil(cfg, side)}`;
    case 'button':
      return `the ${side} button`;
    case 'roller':
      return `the ${side} roller`;
    default:
      return `the air on ${side === 'left' ? '14' : '12'}`;
  }
}

function pilotText(cfg: GuideConfig): string {
  if (cfg.pilotSupply === 'internal') {
    return 'It is **pilot-operated** with internal pilot: a signal only opens a small pilot stage, and air from **port 1** moves the spool. Without pressure on port 1 it does not switch.';
  }
  if (cfg.pilotSupply === 'external') {
    return 'It is **pilot-operated** with external pilot: a signal only opens a small pilot stage, and air from **port X** moves the spool. X must have pressure, but port 1 need not.';
  }
  return 'It is **direct**: each signal moves the spool by its own force, with no pilot stage in between.';
}

/** In depth: how one end does its work in this valve. */
function endSection(cfg: GuideConfig, side: Side): GuideSection {
  const port = side === 'left' ? '14' : '12';
  const to = side === 'left' ? '1 → 4' : '1 → 2';
  const direct = cfg.pilotSupply === 'none';
  const from = cfg.pilotSupply === 'external' ? 'port X' : 'port 1';
  const then = direct
    ? ''
    : ` Here it only opens the pilot stage. Air from ${from} then presses on a piston and moves the spool to ${to}.`;
  const other = side === 'left' ? cfg.right : cfg.left;
  const mono = cfg.valve === '52' && cfg.right === 'spring';
  const holding =
    cfg.valve === '53' || mono
      ? 'It must stay on for as long as the position is wanted.'
      : 'A short signal is enough, as the valve has a memory.';
  const heading = `The ${side} end: ${ONE[cfg[side] ?? 'air']}`;
  switch (cfg[side]) {
    case 'solenoid':
      return {
        heading,
        paragraphs: [
          `Current in the coil pulls an iron core.${direct ? ` The core pushes the spool to ${to} by itself, which takes a fairly strong coil.` : then} ${holding}`,
          `In the electric diagram, the "Solenoid (valve coil)" with the name **${coil(cfg, side)}** is the same coil. ${
            other === 'solenoid'
              ? `Lock it out from the other coil with a normally closed contact, so that ${coil(cfg, 'left')} and ${coil(cfg, 'right')} are never on together.`
              : cfg.valve === '52' && mono
                ? 'If a push button starts the movement, a relay with self-holding keeps the coil on.'
                : 'Connect it between its contacts and 0 V.'
          }`,
        ],
      };
    case 'button':
      return {
        heading,
        paragraphs: [
          `Pressed by hand.${direct ? ` The finger moves the spool to ${to} directly, so this is for small valves.` : then} ${holding}`,
          'In the simulation, hold the mouse button on this half of the valve. Ctrl and click keeps it pressed.',
        ],
      };
    case 'roller':
      return {
        heading,
        paragraphs: [
          `Pressed by a cam on the cylinder rod, at the sensor **${sensor(cfg, side)}**.${direct ? ` The cam moves the spool to ${to} directly.` : then} ${holding}`,
          'The name of the sensor tells which cylinder and which position: 0 is fully in, 1 is fully out. The valve can be drawn anywhere in the diagram.',
        ],
      };
    default:
      return {
        heading,
        paragraphs: [
          `A signal from another valve comes in through port ${port}.${direct ? ` It presses on the end of the spool and moves it to ${to}.` : then} ${holding}`,
          `In Flow simulation the signal needs at least 1.5 bar. It must also be **vented** afterwards, through the exhaust of the valve that sent it. Otherwise it stays on${mono || cfg.valve === '53' ? '.' : ' and blocks the opposite signal.'}`,
        ],
      };
  }
}

function failures(cfg: GuideConfig): string[][] {
  const mono = cfg.valve === '52' && cfg.right === 'spring';
  const is53 = cfg.valve === '53';
  const sol = (['left', 'right'] as const).filter((s) => cfg[s] === 'solenoid');
  const air = (['left', 'right'] as const).filter((s) => cfg[s] === 'air');
  const centre = CENTRE[cfg.centre ?? 'closed'];
  const back = is53
    ? `The springs centre the valve. The rod: ${centre?.rod.toLowerCase()}`
    : mono
      ? 'The spring returns the valve, and the rod goes in'
      : 'The valve stays where it is, and a movement that has begun is completed';
  const rows: string[][] = [];
  if (sol.length > 0) {
    rows.push([
      'The electricity fails',
      sol.length === 2 || mono
        ? back
        : `${cap(endThing(cfg, sol[0] ?? 'left'))} cannot act. ${is53 ? 'If it was holding the valve, the springs centre it' : 'The valve stays where it is until the other end gets a signal'}`,
    ]);
  }
  if (air.length > 0) {
    rows.push([
      air.length === 2
        ? 'A signal line comes loose'
        : `The line to ${air[0] === 'left' ? '14' : '12'} comes loose`,
      is53 || mono ? back : 'The valve stays, but can no longer be switched to that side',
    ]);
  }
  rows.push([
    'The supply to port 1 fails',
    `The cylinder loses its force. ${
      cfg.pilotSupply === 'internal'
        ? is53
          ? 'The pilot air is gone too, so the springs centre the valve'
          : mono
            ? 'The pilot air is gone too, so the spring returns the valve. If the signal is still on when the pressure comes back, the valve switches again'
            : 'The pilot air is gone too, so the valve stays where it is and cannot be switched'
        : `The valve itself still obeys its signals${cfg.pilotSupply === 'external' ? ', as long as X has pressure' : ''}`
    }`,
  ]);
  if (cfg.pilotSupply === 'external') {
    rows.push([
      'The supply to X fails',
      is53 || mono ? back : 'The valve stays where it is and cannot be switched',
    ]);
  }
  rows.push([
    'A signal sticks on',
    is53
      ? 'The valve stays in that position. If the other signal comes too, the springs centre it'
      : mono
        ? 'The rod stays out'
        : 'The opposite signal does nothing: signal overlap',
  ]);
  return rows;
}

const FIVE_PORT: Configurable = {
  start(pageId) {
    const base = {
      left: 'air',
      right: 'air',
      centre: 'closed',
      pilotSupply: 'none',
      startPos: '1',
      silencer3: 'silencer',
      silencer5: 'silencer',
      shown: 'rest',
    };
    if (pageId === 'valve53') return { ...base, valve: '53' };
    if (pageId === 'solenoidvalves') {
      return { ...base, valve: '52', left: 'solenoid', right: 'spring', pilotSupply: 'internal' };
    }
    return { ...base, valve: '52' };
  },

  fromComponent(type, snap) {
    const five2 = configFromLegacy(type, snap);
    const c = five2 ?? config53FromLegacy(type, snap);
    if (!c) return null;
    return {
      valve: five2 ? '52' : '53',
      left: str(c.left, 'air'),
      right: str(c.right, 'air'),
      centre: str(c.centre, 'closed'),
      pilotSupply: str(c.pilotSupply, 'none'),
      startPos: c.startPos === 0 ? '0' : '1',
      silencer3: str(c.silencer3, 'silencer'),
      silencer5: str(c.silencer5, 'silencer'),
      key14: str(c.key14, ''),
      key12: str(c.key12, ''),
      sensor14: str(c.sensor14, ''),
      sensor12: str(c.sensor12, ''),
      shown: 'rest',
    };
  },

  fields(cfg, sensors) {
    const is53 = cfg.valve === '53';
    const mono = !is53 && cfg.right === 'spring';
    return [
      {
        key: 'valve',
        label: 'Valve',
        options: [
          ['52', '5/2'],
          ['53', '5/3'],
        ],
      },
      { key: 'left', label: 'Left end (14)', options: ENDS },
      {
        key: 'right',
        label: 'Right end (12)',
        options: is53 ? ENDS : [...ENDS, ['spring', 'Spring']],
      },
      ...(cfg.left === 'roller'
        ? sensorField('sensor14', 'Left roller sensor', cfg.sensor14, sensors)
        : []),
      ...(cfg.right === 'roller'
        ? sensorField('sensor12', 'Right roller sensor', cfg.sensor12, sensors)
        : []),
      ...(is53
        ? [
            {
              key: 'centre',
              label: 'Centre',
              options: [
                ['closed', 'Closed'],
                ['exhaust', 'Exhausted'],
                ['pressure', 'Pressurized'],
              ] as Array<[string, string]>,
            },
          ]
        : []),
      {
        key: 'pilotSupply',
        label: 'Pilot',
        options: [
          ['none', 'Direct'],
          ['internal', 'Internal pilot (1)'],
          ['external', 'External pilot (X)'],
        ],
      },
      ...(!is53 && !mono
        ? [
            {
              key: 'startPos',
              label: 'Starts in',
              options: [
                ['1', '1→2 (rod in)'],
                ['0', '1→4 (rod out)'],
              ] as Array<[string, string]>,
            },
          ]
        : []),
      { key: 'silencer3', label: 'Port 3 end', options: PORT_ENDS },
      { key: 'silencer5', label: 'Port 5 end', options: PORT_ENDS },
      {
        key: 'shown',
        label: 'Drawn with',
        options: [
          ['rest', 'No signal'],
          ['left', 'Signal on the left'],
          ...(mono ? [] : ([['right', 'Signal on the right']] as Array<[string, string]>)),
        ],
      },
    ];
  },

  symbol(cfg) {
    const is53 = cfg.valve === '53';
    const rest = cfg.right === 'spring' || cfg.startPos !== '0' ? 1 : 0;
    const state = is53
      ? { rest: 'C', left: 'L', right: 'R' }[cfg.shown ?? 'rest']
      : { rest, left: 0, right: 1 }[cfg.shown ?? 'rest'];
    return {
      type: is53 ? 'valve53Cfg' : 'valve52Cfg',
      state: {
        left: cfg.left,
        right: cfg.right,
        pilotSupply: cfg.pilotSupply,
        ...(is53 ? { centre: cfg.centre } : { startPos: cfg.startPos === '0' ? 0 : 1 }),
        key14: cfg.left === 'solenoid' ? coil(cfg, 'left') : '',
        key12: cfg.right === 'solenoid' ? coil(cfg, 'right') : '',
        sensor14: cfg.left === 'roller' ? sensor(cfg, 'left') : '',
        sensor12: cfg.right === 'roller' ? sensor(cfg, 'right') : '',
        silencer3: cfg.silencer3,
        silencer5: cfg.silencer5,
        state,
      },
    };
  },

  describe(cfg, depth) {
    const is53 = cfg.valve === '53';
    const mono = !is53 && cfg.right === 'spring';
    const centre = CENTRE[cfg.centre ?? 'closed'] ?? CENTRE.closed!;
    const S14 = signal(cfg, 'left');
    const S12 = signal(cfg, 'right');
    const ends =
      cfg.left === cfg.right
        ? (PLURAL[cfg.left ?? 'air'] ?? '')
        : `${ONE[cfg.left ?? 'air']} and ${ONE[cfg.right ?? 'air']}`;
    const pilotName = { internal: ', internal pilot', external: ', external pilot' }[
      cfg.pilotSupply ?? ''
    ];
    const title = `${is53 ? '5/3' : '5/2'} valve with ${ends}${is53 ? `, ${centre.name}` : ''}${pilotName ?? ''}`;

    const intro = [
      is53
        ? `A valve with **three positions**. ${cap(S14)} sends the rod out, and ${S12} brings it in. Without a signal, springs hold it in the middle. ${centre.text}`
        : mono
          ? `A **monostable** valve. ${cap(S14)} sends the rod out. As soon as that signal ends, the spring returns the valve and the rod goes in.`
          : `A **bistable** valve, a memory. ${cap(S14)} sends the rod out, and ${S12} brings it in. A short signal is enough: the valve stays where it was last put.`,
      ...(depth === 'deep' || cfg.pilotSupply !== 'none' ? [pilotText(cfg)] : []),
    ];

    const OUT = '1 → 4, 2 → 3; 5 blocked';
    const IN = '1 → 2, 4 → 5; 3 blocked';
    const rows: string[][] = is53
      ? [
          ['No signal', centre.ports, centre.rod],
          [cap(S14), '1 → 4, 2 → 3', 'Goes out'],
          [cap(S12), '1 → 2, 4 → 5', 'Goes in'],
          ['Both at once', centre.ports, centre.rod],
        ]
      : mono
        ? [
            ['No signal', IN, 'Goes in, or stays in'],
            [cap(S14), OUT, 'Goes out'],
          ]
        : [
            [
              'At the start',
              cfg.startPos === '0' ? OUT : IN,
              cfg.startPos === '0' ? 'Goes out at once' : 'Stays in',
            ],
            [cap(S14), OUT, 'Goes out'],
            [cap(S12), IN, 'Goes in'],
            ['No signal', 'As before', 'Completes its movement and stays'],
            ['Both at once', 'As before', 'Nothing changes until one of them ends'],
          ];

    const connect: string[][] = [
      ['1', 'Supply air'],
      ['4', 'The cap end of the cylinder (A)'],
      ['2', 'The rod end of the cylinder (B)'],
    ];
    for (const side of ['left', 'right'] as const) {
      const what = side === 'left' ? 'out' : 'in';
      if (cfg[side] === 'air') {
        connect.push([side === 'left' ? '14' : '12', `The signal line that sends the rod ${what}`]);
      } else if (cfg[side] === 'solenoid') {
        connect.push([
          coil(cfg, side),
          `A coil with the same name in the electric diagram. It sends the rod ${what}`,
        ]);
      } else if (cfg[side] === 'roller') {
        connect.push([
          sensor(cfg, side),
          `Choose this sensor as the ${side} roller’s. It sends the rod ${what}`,
        ]);
      } else if (cfg[side] === 'button') {
        connect.push([
          `${cap(side)} button`,
          `Nothing: it is pressed by hand. It sends the rod ${what}`,
        ]);
      }
    }
    if (cfg.pilotSupply === 'external') {
      connect.push([
        'X',
        'Pilot supply: steady air, taken before any throttle or pressure regulator',
      ]);
    }
    connect.push(
      exhaustRow('3', cfg.silencer3, 'port 2'),
      exhaustRow('5', cfg.silencer5, 'port 4'),
    );

    const know: string[] = [];
    if (is53) {
      know.push(
        'The signal must stay on for the whole movement. If it ends too early, the rod does not reach its end position.',
      );
      if (cfg.centre === 'closed')
        know.push(
          'A closed centre is no safety device. A real valve leaks a little, and the rod drifts.',
        );
      if (cfg.centre === 'exhaust')
        know.push(
          'After a stop both sides are empty, so the first movement is fast and hard to slow down.',
        );
      if (cfg.centre === 'pressure')
        know.push('A cylinder with a rod at both ends stands still, as its two areas are equal.');
    } else if (mono) {
      know.push(
        `Keep the signal on for as long as the rod is to stay out.${cfg.left === 'button' ? ' With a push button, that means holding it.' : cfg.left === 'solenoid' ? ' With a coil, use self-holding or a PLC output.' : ''}`,
      );
      know.push(
        'It always starts in the same position, which makes it easy to know where the machine stands.',
      );
    } else {
      know.push(
        'The valve switches only when the opposite signal is gone. If both are on, the first one wins.',
      );
      know.push(
        'After a stop it stands where it was left. Choose "Starts in" to match where the cylinder begins.',
      );
    }
    if (cfg.left === 'roller' && cfg.right === 'roller' && !is53) {
      const same = sensor(cfg, 'left').slice(0, -1) === sensor(cfg, 'right').slice(0, -1);
      if (same) {
        know.push(
          `With ${sensor(cfg, 'left')} on the left and ${sensor(cfg, 'right')} on the right, the cylinder goes back and forth by itself for as long as there is air.`,
        );
      }
    }
    if (cfg.left === 'button' && cfg.right === 'roller' && !is53) {
      know.push(
        'Start by hand, return by itself: one press gives one complete stroke. Hold the button too long, and the return has to wait.',
      );
    }

    const sections: GuideSection[] = [
      { heading: 'What happens', table: { head: ['Signal', 'Connections', 'Rod'], rows } },
      { heading: 'What to connect', table: { head: ['Port or name', 'Use'], rows: connect } },
      { heading: 'Good to know', list: know },
    ];
    if (depth === 'intro') return { title, intro, sections: sections.slice(0, 1) };

    sections.push(endSection(cfg, 'left'));
    if (cfg.right !== 'spring') sections.push(endSection(cfg, 'right'));
    else {
      sections.push({
        heading: 'The right end: spring',
        paragraphs: [
          `The spring pushes the spool towards 1 → 2 all the time. ${cap(S14)} has to overcome it, and holds it compressed while the signal lasts. The spring needs neither air nor electricity, which is why this valve has a known position when everything else is gone.`,
        ],
      });
    }

    sections.push(
      cfg.pilotSupply === 'none'
        ? {
            heading: 'Why direct, and what the limit is',
            paragraphs: [
              'Nothing but the signal itself is needed, so the valve switches also at very low pressure on port 1, and with vacuum. The price is force: the larger the valve, the harder it is to move.',
              cfg.left === 'solenoid' || cfg.right === 'solenoid'
                ? 'With a solenoid that means a larger, warmer coil that takes more current. Most real solenoid valves of this kind are therefore pilot-operated: try "Internal pilot" above and compare.'
                : cfg.left === 'air' || cfg.right === 'air'
                  ? 'With an air pilot the force is seldom a problem, because the signal presses on the whole end of the spool.'
                  : 'With a button or roller it suits small valves. On a larger one, choose a pilot stage.',
            ],
          }
        : cfg.pilotSupply === 'internal'
          ? {
              heading: 'The pilot air comes from port 1',
              paragraphs: [
                'A small drilling inside the valve leads air from port 1 to the pilot stage. No extra line is needed, which makes it the usual choice.',
                'The valve depends on the pressure on port 1: in Flow simulation at least 1.5 bar. If a throttle, a thin line or a pressure reducing valve sits before port 1, the pressure can fall when the cylinder starts to move. Then change to external pilot.',
              ],
            }
          : {
              heading: 'The pilot air comes from port X',
              paragraphs: [
                'The pilot stage has a supply of its own, so the pressure on port 1 can be low, vary, be throttled or even be vacuum. X needs at least 1.5 bar in Flow simulation.',
                'Take the air for X straight from the source, before any throttle or pressure reducing valve. A forgotten X is the usual reason why such a valve does not switch.',
              ],
            },
    );

    if (is53) {
      sections.push({
        heading: `The middle position: ${centre.name}`,
        paragraphs: [
          centre.text,
          cfg.centre === 'closed'
            ? 'How far the rod glides before it stops depends on its speed, the load and how much air there is in the lines. For an exact position, use a mechanical stop.'
            : cfg.centre === 'exhaust'
              ? 'At the next signal one side fills while the other holds no air that can brake. Fill slowly, or let the machine start gently, to avoid a violent first stroke.'
              : 'The force outwards is the pressure times the area of the rod. For a 12 mm rod at 6 bar that is about 68 N. If friction and load are larger, the rod stands still.',
        ],
      });
    } else if (!mono) {
      sections.push({
        heading: 'How the memory works, and signal overlap',
        paragraphs: [
          'When no signal is on, nothing pushes the spool, and friction keeps it in place. That is the whole memory: it needs neither air nor current.',
          `The weakness is overlap. If ${endThing(cfg, 'left')} is still on when ${endThing(cfg, 'right')} comes, nothing happens. ${
            cfg.left === 'solenoid' && cfg.right === 'solenoid'
              ? 'In an electric circuit, let each step switch off the previous one, or interlock the two coils.'
              : 'Make the first signal short: a one-way roller, a pulse from a time delay valve, or a cascade.'
          }`,
        ],
      });
    }

    sections.push({
      heading: 'If something fails',
      table: { head: ['Fault', 'What this valve does'], rows: failures(cfg) },
    });

    const open = [cfg.silencer3 === 'none' ? '3' : '', cfg.silencer5 === 'none' ? '5' : ''].filter(
      Boolean,
    );
    sections.push({
      heading: 'Speed control with this valve',
      paragraphs: [
        open.length === 2
          ? 'Both exhaust ports are open. A throttle on port 3 sets the speed out, and one on port 5 the speed in. Both throttle the exhaust (meter-out), which gives even movement.'
          : open.length === 1
            ? `Port ${open[0]} is open, so a throttle there can set the speed ${open[0] === '3' ? 'out' : 'in'}. For the other direction, use a one-way flow control valve at the cylinder, or change that port end to "Port" too.`
            : 'The exhaust ports are not free, so put a one-way flow control valve at each cylinder port, turned so that it throttles the air leaving the cylinder. Or change the port ends to "Port" and fit throttles there.',
      ],
    });

    const suits = is53
      ? {
          closed: 'Suits stopping on the way, and jogging a cylinder in short steps.',
          exhaust:
            'Suits machines where the rod has to be moved by hand when setting up or clearing a jam.',
          pressure: 'Suits cylinders with a rod at both ends, and a small steady force outwards.',
        }[cfg.centre ?? 'closed']
      : mono
        ? 'Suits movements where "rod in" is the safe position, and where the rod must return by itself.'
        : 'Suits sequences and clamps: a short signal is enough, and the movement is completed even if the signal is lost.';
    const avoid = is53
      ? 'Think twice when a hanging load has to be held safely. That takes a mechanical lock.'
      : mono
        ? 'Think twice when the rod holds a workpiece that must not be dropped if the signal is lost. If "rod out" is the safe position, swap the lines on 2 and 4.'
        : 'Think twice when the machine must go to a known position after a fault. A memory stays where it is.';
    sections.push({ heading: 'When to choose it', list: [suits ?? '', avoid] });

    const press = (side: Side): string =>
      cfg[side] === 'button'
        ? `Hold the mouse on the ${side} half of the valve`
        : cfg[side] === 'solenoid'
          ? `Give ${coil(cfg, side)} current: +24 V, a push button, the coil ${coil(cfg, side)} and 0 V`
          : cfg[side] === 'roller'
            ? `Let the cylinder reach ${sensor(cfg, side)}`
            : `Connect a 3/2 push button to ${side === 'left' ? '14' : '12'} and press it`;
    sections.push({
      heading: 'Try it in PneuGineer',
      list: [
        `Connect a source to 1${cfg.pilotSupply === 'external' ? ' and another to X' : ''}, and a double-acting cylinder to 4 and 2.`,
        `${press('left')}. The rod should go out.`,
        is53
          ? `End the signal while the rod is moving. The rod: ${centre.rod.toLowerCase()}.`
          : mono
            ? 'End the signal. The rod should go in.'
            : `End the signal. The rod should stay out. ${press('right')}, and it should go in.`,
        cfg.pilotSupply === 'internal'
          ? 'Remove the source from 1 and try again. The valve should not switch.'
          : cfg.pilotSupply === 'external'
            ? 'Remove the source from X and try again. The valve should not switch.'
            : 'Remove the source from 1 and try again. The valve still switches, but the cylinder stands still.',
      ],
    });
    return { title, intro, sections };
  },
};

// ---------------------------------------------------------------- 3/2

/** The 3/2 valve's type for each control mode. */
export const TYPE_32: Record<string, string> = {
  button: 'pushButton32',
  limit: 'limitValve32',
  air: 'airValve32',
};

const THREE_PORT: Configurable = {
  start(pageId) {
    return {
      mode: pageId === 'valve32limit' ? 'limit' : pageId === 'valve32air' ? 'air' : 'button',
      normallyOpen: 'no',
      roller: 'roller',
      silencer3: 'silencer',
      shown: 'rest',
    };
  },

  fromComponent(type, snap) {
    const mode = Object.keys(TYPE_32).find((m) => TYPE_32[m] === type);
    if (!mode) return null;
    return {
      mode,
      normallyOpen: snap.normallyOpen ? 'yes' : 'no',
      roller: str(snap.roller, 'roller'),
      silencer3: str(snap.silencer3, 'silencer'),
      sensorKey: str(snap.sensorKey, ''),
      shown: 'rest',
    };
  },

  fields(cfg, sensors) {
    return [
      {
        key: 'mode',
        label: 'Control mode',
        options: [
          ['button', 'Push button'],
          ['limit', 'Limit switch'],
          ['air', 'Air-piloted'],
        ],
      },
      {
        key: 'normallyOpen',
        label: 'At rest',
        options: [
          ['no', 'Normally closed (NC)'],
          ['yes', 'Normally open (NO)'],
        ],
      },
      ...(cfg.mode === 'limit'
        ? [
            {
              key: 'roller',
              label: 'Roller',
              options: [
                ['roller', 'Roller lever'],
                ['oneWayExtend', 'One-way, trips on extend'],
                ['oneWayRetract', 'One-way, trips on retract'],
              ] as Array<[string, string]>,
            },
            ...sensorField('sensorKey', 'Sensor', cfg.sensorKey, sensors),
          ]
        : []),
      { key: 'silencer3', label: 'Port 3 end', options: PORT_ENDS },
      {
        key: 'shown',
        label: 'Drawn',
        options: [
          ['rest', 'At rest'],
          ['on', 'Actuated'],
        ],
      },
    ];
  },

  symbol(cfg) {
    return {
      type: TYPE_32[cfg.mode ?? 'button'] ?? 'pushButton32',
      state: {
        normallyOpen: cfg.normallyOpen === 'yes',
        silencer3: cfg.silencer3,
        active: cfg.shown === 'on',
        ...(cfg.mode === 'limit'
          ? { roller: cfg.roller, sensorKey: str(cfg.sensorKey, 'A1') }
          : {}),
      },
    };
  },

  describe(cfg, depth) {
    const no = cfg.normallyOpen === 'yes';
    const mode = cfg.mode ?? 'button';
    const oneWay = mode === 'limit' && cfg.roller !== 'roller';
    const key = str(cfg.sensorKey, 'A1');
    const way = cfg.roller === 'oneWayRetract' ? 'in' : 'out';
    const pilot = no ? '10' : '12';
    const name = {
      button: '3/2 push button',
      limit: oneWay
        ? `3/2 one-way roller valve, trips on ${way === 'in' ? 'retract' : 'extend'}`
        : '3/2 roller valve',
      air: '3/2 air-piloted valve',
    }[mode];
    const title = `${name}, normally ${no ? 'open' : 'closed'}`;
    const acted =
      {
        button: 'the button is held',
        limit: oneWay ? `the rod passes ${key} on its way ${way}` : `the rod is at ${key}`,
        air: `there is air on ${pilot}`,
      }[mode] ?? '';
    const intro = [
      no
        ? `At rest air passes **1 → 2**. While ${acted}, port 1 is blocked and 2 is vented through 3, so the output **disappears**.`
        : `At rest port 1 is blocked and 2 is vented through 3. While ${acted}, air passes **1 → 2**, so the output **comes on**.`,
      {
        button:
          'A person decides when it switches. The spring returns it as soon as the button is released.',
        limit: oneWay
          ? `The machine decides. The cam presses the roller only when the rod goes **${way}**. The other way the roller folds, and nothing happens. The signal is a short pulse as the cam passes.`
          : 'The machine decides. The signal lasts for as long as the cylinder stays in that position.',
        air: 'Another valve decides, by sending air. The signal only pushes the spool; it does not mix with the air going through the valve.',
      }[mode] ?? '',
    ];
    const ON = '1 → 2; 3 blocked';
    const OFF = '2 → 3; 1 blocked';
    const connect: string[][] = [
      ['1', 'Supply air'],
      ['2', 'A single-acting cylinder, or the pilot port of another valve'],
      exhaustRow('3', cfg.silencer3, 'port 2'),
    ];
    if (mode === 'air') connect.push([pilot, 'The signal line from another valve']);
    if (mode === 'limit')
      connect.push([
        key,
        'Choose this as the Sensor key. It ties the valve to its place on the cylinder',
      ]);

    const know = [
      no
        ? 'With its supply connected it gives air from the first moment. A push cylinder on port 2 is out until the valve is actuated.'
        : 'It gives nothing until something happens, which suits start and position signals.',
    ];
    if (mode === 'button')
      know.push(
        'It has no memory. Let it switch a bistable valve if a short press should start something longer.',
      );
    if (oneWay)
      know.push(
        'Place it just before the end of the stroke, for example at 90 to 95 %. At the very end the cam would stay on the roller.',
      );
    else if (mode === 'limit')
      know.push(
        'The signal stays on, so check that it does not hold a memory valve that should be switched back (signal overlap).',
      );
    if (mode === 'air')
      know.push(`The valve that sends the signal must also vent it. Otherwise ${pilot} stays on.`);

    const sections: GuideSection[] = [
      {
        heading: 'What happens',
        table: {
          head: ['State', 'Connections', 'Push cylinder on port 2'],
          rows: [
            ['At rest', no ? ON : OFF, no ? 'Out' : 'In'],
            [`While ${acted}`, no ? OFF : ON, no ? 'Goes in, by its spring' : 'Goes out'],
          ],
        },
      },
      { heading: 'What to connect', table: { head: ['Port or name', 'Use'], rows: connect } },
      { heading: 'Good to know', list: know },
    ];
    if (depth === 'intro') {
      return { title, intro: intro.slice(0, 1), sections: sections.slice(0, 1) };
    }

    sections.push(
      {
        button: {
          heading: 'How the button works',
          paragraphs: [
            'The finger pushes the spool directly, against the spring. That is why hand-operated valves are small: they give signals, or drive a small cylinder.',
            'In the simulation, hold the mouse on the valve. Ctrl and click keeps it pressed until you let go of Ctrl or click again.',
          ],
        },
        limit: {
          heading: 'How the roller works',
          paragraphs: [
            oneWay
              ? `The roller sits on a hinged arm. Coming one way (rod going ${way}), the cam presses arm and spool down. Coming the other way, it only folds the arm aside.`
              : 'The cam rolls up on the roller and presses the spool down. It works the same from both directions.',
            oneWay
              ? 'The signal proves that the rod has passed, not that it has reached its end. If that matters, use an ordinary roller at the end position and remove the overlap with a cascade.'
              : `The sensor ${key} is a range of the stroke. While the rod is within it, the roller is pressed. A wider range gives an earlier and longer signal.`,
          ],
        },
        air: {
          heading: 'How the pilot works',
          paragraphs: [
            `Air on ${pilot} presses on the end of the spool and overcomes the spring. In Flow simulation that takes at least 1.5 bar.`,
            `The number tells the function: ${no ? '**10** means that a signal closes the supply' : '**12** means that a signal connects 1 to 2'}.`,
          ],
        },
      }[mode] ?? { heading: '' },
      {
        heading: no ? 'The logic: NOT' : 'The logic: YES',
        paragraphs: [
          no
            ? 'Output = NOT signal. Useful for a stop, for a signal that should be there until something happens, and for blocking another signal.'
            : 'Output = signal. Used alone it repeats the signal with fresh pressure from port 1. Feed port 1 from another signal instead of the source, and you get AND.',
        ],
      },
      {
        heading: 'If something fails',
        table: {
          head: ['Fault', 'What this valve does'],
          rows: [
            [
              'The supply to port 1 fails',
              `No output, ${no ? 'the same as when it is actuated' : 'the same as at rest'}`,
            ],
            ...(mode === 'air'
              ? [
                  [
                    `The line to ${pilot} comes loose`,
                    `The spring returns it to rest: the output ${no ? 'comes on' : 'disappears'}`,
                  ],
                ]
              : []),
            [
              'The line from port 2 comes loose',
              `The next valve gets no signal${no ? ', the same as when this one is actuated' : ''}. Air blows out of the line ${no ? 'at rest' : 'when the valve is actuated'}`,
            ],
            [
              'The spring breaks',
              `It may stay actuated: the output is ${no ? 'gone' : 'stuck on'}`,
            ],
          ],
        },
        after: [
          no
            ? 'A lost line or lost supply has the same effect as the signal itself. That is an advantage for a stop function.'
            : 'A lost line or lost supply gives no signal, so the machine waits instead of starting.',
        ],
      },
      {
        heading: 'Try it in PneuGineer',
        list: [
          'Connect a source to 1 and a single-acting push cylinder to 2.',
          `Press Play. The rod should ${no ? 'go out at once' : 'stay in'}.`,
          {
            button: `Hold the mouse on the valve. The rod should go ${no ? 'in' : 'out'}, and back when you let go.`,
            limit: `Add a second cylinder with the sensor ${key} and let it run. Watch when the valve switches${oneWay ? ', and that nothing happens in the other direction' : ''}.`,
            air: `Connect a 3/2 push button to ${pilot} and press it. The rod should go ${no ? 'in' : 'out'}.`,
          }[mode] ?? '',
        ],
      },
    );
    return { title, intro, sections };
  },
};

// ---------------------------------------------------------------- time delay valve

const TIME_DELAY: Configurable = {
  start: () => ({ offDelay: 'no', normallyOpen: 'no', delaySec: '2', silencer3: 'silencer' }),

  fromComponent(type, snap) {
    if (type !== 'timeDelayValve') return null;
    return {
      offDelay: snap.offDelay ? 'yes' : 'no',
      normallyOpen: snap.normallyOpen ? 'yes' : 'no',
      delaySec: String(snap.delaySec ?? 2),
      silencer3: str(snap.silencer3, 'silencer'),
    };
  },

  fields(cfg) {
    const times = ['0.5', '1', '2', '5', '10'];
    const own = cfg.delaySec;
    if (own && !times.includes(own) && Number.isFinite(Number(own))) times.push(own);
    times.sort((a, b) => Number(a) - Number(b));
    return [
      {
        key: 'offDelay',
        label: 'Delay',
        options: [
          ['no', 'On-delay'],
          ['yes', 'Off-delay'],
        ],
      },
      {
        key: 'normallyOpen',
        label: 'At rest',
        options: [
          ['no', 'Normally closed (NC)'],
          ['yes', 'Normally open (NO)'],
        ],
      },
      { key: 'delaySec', label: 'Time', options: times.map((t) => [t, `${t} s`]) },
      { key: 'silencer3', label: 'Port 3 end', options: PORT_ENDS },
    ];
  },

  symbol: (cfg) => ({
    type: 'timeDelayValve',
    state: {
      offDelay: cfg.offDelay === 'yes',
      normallyOpen: cfg.normallyOpen === 'yes',
      delaySec: Number(cfg.delaySec ?? 2),
      silencer3: cfg.silencer3,
    },
  }),

  describe(cfg, depth) {
    const off = cfg.offDelay === 'yes';
    const no = cfg.normallyOpen === 'yes';
    const t = `${cfg.delaySec ?? '2'} s`;
    const port = no ? '10' : '12';
    const comes = no ? 'disappears' : 'comes on';
    const goes = no ? 'comes back' : 'disappears';
    const title = `Time delay valve, ${off ? 'off' : 'on'}-delay ${t}, normally ${no ? 'open' : 'closed'}`;
    const intro = [
      off
        ? `When ${port} gets air, the output ${comes} **at once**. When ${port} is vented, the output ${goes} after **${t}**.`
        : `When ${port} has had air for **${t}**, the output ${comes}. When ${port} is vented, the output ${goes} **at once**.`,
      off
        ? `It keeps the effect of a signal for ${t} after the signal itself has gone.`
        : `A signal shorter than ${t} has no effect at all: the reservoir is emptied before the valve switches.`,
    ];
    const has = no ? 'On' : 'Off';
    const hasNot = no ? 'Off' : 'On';
    const sections: GuideSection[] = [
      {
        heading: 'What happens over time',
        table: {
          head: ['Event', `Output on 2`],
          rows: off
            ? [
                ['No signal', has],
                [`${port} gets air`, `${hasNot} at once`],
                [`${port} is vented`, `Still ${hasNot.toLowerCase()} for ${t}`],
                [`${t} later`, has],
              ]
            : [
                ['No signal', has],
                [`${port} gets air`, `Still ${has.toLowerCase()} for ${t}`],
                [`${t} later`, hasNot],
                [`${port} is vented`, `${has} at once`],
              ],
        },
      },
      {
        heading: 'What to connect',
        table: {
          head: ['Port', 'Use'],
          rows: [
            [port, 'The signal that starts the time'],
            ['1', 'Supply air'],
            ['2', 'The valve that is to get the delayed signal'],
            exhaustRow('3', cfg.silencer3, 'port 2'),
          ],
        },
      },
      {
        heading: 'Good to know',
        list: [
          !off && !no
            ? `Typical use: hold a cylinder out for ${t}. The end position gives the signal, and the output sends the cylinder back.`
            : !off && no
              ? `Feed 1 and 10 from the same signal, and a long signal becomes a pulse of ${t}. That removes signal overlap.`
              : off && !no
                ? `Typical use: keep blowing air for ${t} after the cylinder has left its position.`
                : `Typical use: block a new start until ${t} after the previous signal has gone.`,
          'The time holds at 6 bar. At a lower pressure it changes.',
        ],
      },
    ];
    if (depth === 'intro') {
      return { title, intro: intro.slice(0, 1), sections: sections.slice(0, 1) };
    }
    sections.push(
      {
        heading: 'Which way the air is throttled',
        paragraphs: [
          off
            ? 'The check valve is turned so that the reservoir **fills** freely and **empties** through the throttle. The valve therefore switches directly, and is held until the pressure in the reservoir has sunk to 1 bar.'
            : 'The check valve is turned so that the reservoir **fills** through the throttle and **empties** freely. The valve switches when the pressure in the reservoir has reached 3 bar, and goes back directly when the signal ends.',
          `You set ${t}, and the program works out how far the throttle has to be open. On a real valve you turn the screw and measure.`,
        ],
      },
      {
        heading: 'The same function in a PLC',
        paragraphs: [
          `Use ${off ? '**TOF** (off-delay)' : '**TON** (on-delay)'} with PT = ${t}${no ? ', and invert its output with NOT' : ''}. It keeps the time more exactly, and does not depend on the pressure.`,
        ],
      },
      {
        heading: 'If something fails',
        table: {
          head: ['Fault', 'What this valve does'],
          rows: [
            ['The supply to port 1 fails', 'No output, whatever the time is'],
            [
              `The signal on ${port} is lost`,
              off
                ? `The output ${goes} after ${t}`
                : `The output ${goes} at once, and the time starts over at the next signal`,
            ],
            ['Dirt narrows the throttle', 'The time gets longer'],
          ],
        },
      },
      {
        heading: 'Try it in PneuGineer',
        list: [
          `Connect a source to 1, a 3/2 push button to ${port} and a single-acting cylinder to 2.`,
          `Press Play. The cylinder should ${no ? 'go out' : 'stay in'}.`,
          off
            ? `Press the button briefly. The cylinder reacts at once, and goes back about ${t} after you let go.`
            : `Hold the button for longer than ${t}, and the cylinder reacts. Press it for a shorter time, and nothing happens.`,
        ],
      },
    );
    return { title, intro, sections };
  },
};

const BY_PAGE: Record<string, Configurable> = {
  valve52: FIVE_PORT,
  valve53: FIVE_PORT,
  solenoidvalves: FIVE_PORT,
  valve32button: THREE_PORT,
  valve32limit: THREE_PORT,
  valve32air: THREE_PORT,
  timedelay: TIME_DELAY,
};

/** What can be set up on the page `id`, if anything. */
export function configurableFor(id: string): Configurable | undefined {
  return BY_PAGE[id];
}
