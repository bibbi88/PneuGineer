import type { GuideEntry } from './types';

const SOURCES = 'Sources';
const ACTUATORS = 'Actuators';

const SENSORS_SECTION = {
  heading: 'Sensors along the stroke',
  paragraphs: [
    'Every cylinder reports where its rod is through named sensors. Cylinder A starts with **A0** (fully in) and **A1** (fully out). You can add more, and set the range of the stroke where each is on.',
    'A sensor does nothing by itself. Something has to read it: a limit valve with that sensor key, or an electric contact with that signal name.',
  ],
};

const LOSSES_SECTION = {
  heading: 'Size, load and losses',
  table: {
    head: ['Setting', 'What it changes'],
    rows: [
      [
        'Bore Ø',
        'The piston area, so the force. Also the air used: a larger cylinder is slower on the same valve.',
      ],
      ['Rod Ø', 'The rod takes up area on its own side, so that side is weaker.'],
      ['Stroke', 'How far the rod travels.'],
      [
        'Moving mass',
        'What has to be accelerated. A large mass starts slowly and hits the end hard.',
      ],
      [
        'Load force',
        'A constant force on the rod. Positive works against the rod going out, like a weight being lifted. Negative pulls it out.',
      ],
      [
        'Losses',
        'Seal friction typical for the size, or an efficiency η, where the rod gives F = p · A · η.',
      ],
      ['Show force', 'Writes the present force beside the cylinder.'],
    ],
  },
  after: ['Load, mass and losses matter in Flow simulation, not in the simpler Logic mode.'],
};

export const ACTUATOR_ENTRIES: GuideEntry[] = [
  {
    id: 'source',
    title: 'Pressure source',
    category: SOURCES,
    types: ['source'],
    keywords: ['compressor', 'supply', '6 bar', 'air service unit'],
    symbol: { type: 'source' },
    intro: [
      'Where the compressed air comes from. It stands for everything ahead of the circuit: compressor, tank, filter and main regulator. It delivers **6 bar**, the usual working pressure in industry.',
    ],
    ports: [['Outlet', 'Compressed air to the circuit, usually to port 1 of the valves']],
    sections: [
      {
        heading: 'In use',
        list: [
          'You can place several sources in a diagram. They are the same supply, drawn more than once to avoid long lines.',
          'During Flow simulation the source shows how much air is being drawn from it, in l/min.',
          'Right-click a port on another component to add a source to it directly.',
        ],
      },
      {
        heading: 'Need less than 6 bar?',
        paragraphs: [
          'Put a pressure reducing valve after the source, for the part of the circuit that needs it.',
        ],
      },
      {
        heading: 'In a real installation',
        paragraphs: [
          'Air is filtered, dried and regulated before use, normally with a shut-off valve that also vents the machine so nobody works on it under pressure.',
        ],
      },
    ],
    mistakes: [
      [
        'Supply on the wrong port',
        'Supply belongs on port 1. On a working port or an exhaust port, the air leaves through the valve instead.',
      ],
    ],
    related: ['reducer', 'flowbasics'],
  },
  {
    id: 'cylinderdouble',
    title: 'Cylinder, double-acting',
    category: ACTUATORS,
    types: ['cylinderDouble'],
    keywords: ['piston', 'rod', 'bore', 'stroke', 'meter-out'],
    symbol: { type: 'cylinderDouble', state: { pos: 0.4 } },
    intro: [
      'A cylinder driven by air **in both directions**. Air into one end pushes the piston, while the air at the other end has to escape. It is the most common actuator in pneumatics.',
    ],
    ports: [
      ['A', 'Cap end. Air here pushes the rod out.'],
      ['B', 'Rod end. Air here pulls the rod back in.'],
    ],
    sections: [
      {
        heading: 'How it works',
        list: [
          'Both chambers matter. If the air on the way out cannot escape, the piston stops even with full pressure behind it.',
          'It is **stronger going out** than going in, because the rod takes up part of the piston area on the way back.',
          'It holds its end position only as long as the pressure stays on.',
        ],
        after: [
          'It takes a valve with two working ports, normally a 5/2 valve: 4 to A and 2 to B. Then a signal on 14 sends the rod out.',
        ],
      },
      {
        heading: 'Controlling the speed',
        paragraphs: [
          'Use a one-way flow control valve at each cylinder port and throttle the **exhaust** air (meter-out). The piston is then clamped between two air cushions and moves evenly. Throttling the supply (meter-in) easily makes it jerk.',
        ],
      },
      LOSSES_SECTION,
      SENSORS_SECTION,
      {
        heading: 'Start extended',
        paragraphs: [
          'Sets where the piston stands before the simulation starts. Use it when the machine rests with the rod out.',
        ],
      },
    ],
    mistakes: [
      [
        'It does not move',
        'Check that the opposite chamber can exhaust through the valve, and that the load force is less than the pressure can give.',
      ],
      [
        'It moves the wrong way',
        'Lines A and B are swapped, or the valve starts in the other position.',
      ],
      [
        'Both ends have pressure',
        'The rod creeps out, because the cap side has the larger area. It does not stand still.',
      ],
    ],
    related: ['valve52', 'oneway', 'cylindersingle', 'flowbasics'],
  },
  {
    id: 'cylindersingle',
    title: 'Cylinder, single-acting',
    category: ACTUATORS,
    types: ['cylinderSingle'],
    keywords: ['spring return', 'push', 'pull', 'clamp', 'ejector'],
    symbol: { type: 'cylinderSingle', state: { pos: 0.4 } },
    intro: [
      'A cylinder driven by air in **one direction only**. A spring brings it back when the air is let out. It needs one line and only a 3/2 valve.',
    ],
    ports: [['A', 'The only air port. The other chamber breathes freely to the atmosphere.']],
    sections: [
      {
        heading: 'Push or pull',
        variants: [
          {
            title: 'Push',
            text: 'Air pushes the rod out, the spring pulls it back in. At rest the rod is in.',
            symbol: { type: 'cylinderSingle' },
          },
          {
            title: 'Pull',
            text: 'Air pulls the rod in, the spring pushes it out. At rest the rod is out, so it can hold something without air. Somewhat weaker, as air works on the rod side.',
            symbol: {
              type: 'cylinderSingle',
              state: { mode: 'pull', normallyExtended: true, pos: 1 },
            },
          },
        ],
        compare: ['mode'],
      },
      {
        heading: 'Compared with double-acting',
        list: [
          'Uses air for one stroke only, so it is cheaper to run.',
          'Goes to a **known position when the air disappears**, which is often wanted for clamps and stops.',
          'The spring steals force: here about 6 % of the force at 6 bar at the start of the stroke and 14 % at the end.',
          'The return stroke has only the spring behind it, so it is weak. Springs also limit how long the stroke can be in practice.',
        ],
      },
      LOSSES_SECTION,
      SENSORS_SECTION,
    ],
    mistakes: [
      [
        'It does not return',
        'The air has to get out. A 3/2 valve does that through port 3; a check valve in the line, or a line that only shuts off, traps the air.',
      ],
      [
        'It returns slowly',
        'The spring has to push the air out through the whole line. A quick-exhaust valve at the cylinder helps.',
      ],
    ],
    related: ['valve32button', 'quickexhaust', 'cylinderdouble'],
  },
];
