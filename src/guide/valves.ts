import type { GuideEntry, GuideSection } from './types';

const VALVES = 'Directional valves';

const PORTS_32: Array<[string, string]> = [
  ['1', 'Supply air'],
  ['2', 'Output: to a cylinder, or a signal to another valve'],
  ['3', 'Exhaust: lets the air out of 2'],
];

const PORT_END: GuideSection = {
  heading: 'What is on the exhaust port',
  variants: [
    {
      title: 'Exhaust',
      text: 'The open triangle: air is let out straight into the room.',
      symbol: { type: 'airValve32', state: { silencer3: 'silencer' } },
    },
    {
      title: 'Silencer',
      text: 'Air goes out through a silencer. Used on nearly all real machines, as exhausting air is loud. The simulation treats it like a plain exhaust.',
      symbol: { type: 'airValve32', state: { silencer3: 'muffler' } },
    },
    {
      title: 'Port',
      text: 'An open connection. Use it to lead the exhaust somewhere by a line, for example through a throttle.',
      symbol: { type: 'airValve32', state: { silencer3: 'none' } },
    },
  ],
  compare: ['silencer3'],
};

/** The normally closed / normally open choice, drawn with the 3/2 valve `type`. */
function ncNo(type: string): GuideSection {
  return {
    heading: 'Normally closed or normally open',
    paragraphs: ['"Normally" means at rest, with nothing acting on the valve.'],
    variants: [
      {
        title: 'Normally closed (NC)',
        text: 'At rest 1 is blocked and 2 is vented through 3. Actuated, 1 → 2 opens. The usual choice: no signal until something happens.',
        symbol: { type, state: { normallyOpen: false } },
      },
      {
        title: 'Normally open (NO)',
        text: 'At rest air passes 1 → 2. Actuated, 1 is blocked and 2 is vented. Use it for a signal that should disappear, such as a stop.',
        symbol: { type, state: { normallyOpen: true } },
      },
    ],
    compare: ['normallyOpen'],
  };
}

const BUTTON_HEADS: GuideSection = {
  heading: 'Button symbol',
  paragraphs: ['Only the drawing differs. The valve works the same.'],
  variants: [
    {
      title: 'Push button (rounded)',
      text: 'The symbol for a button that is pushed.',
      symbol: { type: 'pushButton32', state: { buttonHead: 'round' } },
    },
    {
      title: 'General manual (bar)',
      text: 'Operated by hand, without saying how: button, lever or knob.',
      symbol: { type: 'pushButton32', state: { buttonHead: 'plain' } },
    },
  ],
  compare: ['buttonHead'],
};

const CONTROL_MODE: GuideSection = {
  heading: 'Control mode',
  paragraphs: [
    'The three 3/2 valves have the same inside. Only what moves them differs, so the inspector can change one into another while its lines stay connected.',
  ],
  variants: [
    { title: 'Push button', text: 'A person decides.', symbol: { type: 'pushButton32' } },
    {
      title: 'Limit switch',
      text: 'A cylinder reaching a position decides.',
      symbol: { type: 'limitValve32' },
    },
    {
      title: 'Air-piloted',
      text: 'Another valve decides, by sending air.',
      symbol: { type: 'airValve32' },
    },
  ],
};

const PORTS_52: Array<[string, string]> = [
  ['1', 'Supply air'],
  ['4', 'Working port, normally to the cap end of the cylinder (rod out)'],
  ['2', 'Working port, normally to the rod end (rod in)'],
  ['5', 'Exhaust for port 4'],
  ['3', 'Exhaust for port 2'],
];

const PILOT_STAGE: GuideSection = {
  heading: 'Pilot: direct or pilot-operated',
  paragraphs: [
    'A large valve is heavy to move by a finger or a small coil. A pilot-operated valve uses the button or coil only to open a small air passage, and lets **the air do the work**. In the symbol, that is the small box with a triangle.',
  ],
  variants: [
    {
      title: 'Direct',
      text: 'The button, roller or coil moves the valve by its own force. Works without any air pressure.',
      symbol: {
        type: 'valve52Cfg',
        state: { left: 'button', right: 'spring', pilotSupply: 'none' },
      },
    },
    {
      title: 'Internal pilot (1)',
      text: 'The pilot air is taken from port 1. No extra line, but without pressure on 1 the valve will not switch.',
      symbol: {
        type: 'valve52Cfg',
        state: { left: 'button', right: 'spring', pilotSupply: 'internal' },
      },
    },
    {
      title: 'External pilot (X)',
      text: 'The pilot air has a port of its own, X. The valve can switch even when 1 has low pressure or none. X must be connected.',
      symbol: {
        type: 'valve52Cfg',
        state: { left: 'button', right: 'spring', pilotSupply: 'external' },
      },
    },
  ],
  compare: ['pilotSupply'],
};

const EXHAUSTS_52: GuideSection = {
  heading: 'Exhaust ports 3 and 5',
  paragraphs: [
    'Each can be a plain exhaust, a silencer or an open port. As every working port has an exhaust of its own, the two directions can be throttled separately: make 3 and 5 open ports and put a throttle on each.',
  ],
};

export const VALVE_ENTRIES: GuideEntry[] = [
  {
    id: 'valve32button',
    title: '3/2 push button',
    category: VALVES,
    types: ['pushButton32'],
    keywords: ['manual', 'start button', 'NC', 'NO', 'monostable'],
    symbol: { type: 'pushButton32' },
    intro: [
      'A hand-operated valve with **three ports and two positions**. It gives an air signal while it is pressed, and a spring takes it back when it is released. Typical use: a start button, or driving a small single-acting cylinder directly.',
    ],
    ports: PORTS_32,
    sections: [
      {
        heading: 'How it works',
        list: [
          'Released: 1 is blocked, and 2 is open to 3. The line after the valve is empty.',
          'Pressed: 1 → 2 is open and 3 is blocked. The line gets pressure.',
        ],
        after: [
          'The third port is what separates it from an ordinary tap. Without it the air would stay trapped in the line, and the next valve would believe the button was still pressed.',
        ],
      },
      {
        heading: 'In the simulation',
        paragraphs: [
          'Hold the mouse button down on the valve to press it. Hold Ctrl and click to keep it pressed: it is released when you let go of Ctrl or click it again.',
        ],
      },
      ncNo('pushButton32'),
      CONTROL_MODE,
      BUTTON_HEADS,
      PORT_END,
    ],
    mistakes: [
      [
        'The signal never goes away',
        'Port 3 is closed or connected to something that cannot vent.',
      ],
      [
        '1 and 3 are swapped',
        'At rest the air goes 3 → 2, so the signal is on when it should be off, and off when the valve is pressed. Supply goes to port 1.',
      ],
    ],
    related: ['valve32limit', 'valve32air', 'cylindersingle', 'and'],
  },
  {
    id: 'valve32limit',
    title: '3/2 limit valve',
    category: VALVES,
    types: ['limitValve32'],
    keywords: ['roller', 'limit switch', 'one-way', 'idle return', 'sensor', 'cam', 'a0', 'a1'],
    symbol: { type: 'limitValve32' },
    intro: [
      'The same 3/2 valve as the push button, but pressed **by the machine**. A cam on the cylinder rod runs over the roller and gives an air signal: "the cylinder has arrived". Limit valves are how a pneumatic sequence knows when to take its next step.',
    ],
    ports: PORTS_32,
    sections: [
      {
        heading: 'Sensor key: which cylinder it stands at',
        paragraphs: [
          'Choose the sensor that presses it, for example **A1** for cylinder A fully out. The valve can be drawn anywhere in the diagram; the name ties it to its place on the cylinder. Without a sensor key it never switches.',
        ],
      },
      {
        heading: 'The roller',
        variants: [
          {
            title: 'Roller lever',
            text: 'Pressed whenever the cylinder is on the sensor, from either direction. The signal lasts as long as the cylinder stays.',
            symbol: { type: 'limitValve32', state: { roller: 'roller' } },
          },
          {
            title: 'One-way, trips on extend',
            text: 'Pressed only when the cam comes from the rod going out. On the way back the roller folds away.',
            symbol: { type: 'limitValve32', state: { roller: 'oneWayExtend' } },
          },
          {
            title: 'One-way, trips on retract',
            text: 'The opposite: pressed only by the rod going in.',
            symbol: { type: 'limitValve32', state: { roller: 'oneWayRetract' } },
          },
        ],
        compare: ['roller'],
      },
      {
        heading: 'Why one-way rollers exist',
        paragraphs: [
          'A signal that stays on can block the next step, when it holds a memory valve that should be switched back (signal overlap). A one-way roller placed **just before** the end of the stroke is passed over and gives only a short signal. For this, add a sensor to the cylinder with a range ending before the end position, such as 90 to 95 %. At the very end the cam would stop on the roller and hold it.',
        ],
      },
      ncNo('limitValve32'),
      CONTROL_MODE,
      PORT_END,
    ],
    mistakes: [
      [
        'It is on from the start',
        'That is right for a valve at the resting position, such as A0. It is drawn actuated because the cylinder stands on it.',
      ],
      [
        'The sequence stops halfway',
        'Look for two signals fighting on the same memory valve. One of them must be made short, or be switched off.',
      ],
    ],
    related: ['sequences', 'valve52', 'timedelay', 'cylinderdouble', 'valve32button'],
  },
  {
    id: 'valve32air',
    title: '3/2 air-piloted valve',
    category: VALVES,
    types: ['airValve32'],
    keywords: ['pilot', 'amplifier', 'relay', 'NOT'],
    symbol: { type: 'airValve32' },
    intro: [
      'A 3/2 valve switched by **an air signal** instead of a hand or a roller. A weak or distant signal can control a larger flow, much as a relay does in an electric circuit.',
    ],
    ports: [
      ...PORTS_32,
      [
        '12 (10 when normally open)',
        'The control signal that switches the valve. The spring returns it when the signal is gone',
      ],
    ],
    sections: [
      {
        heading: 'What it is used for',
        list: [
          '**Amplifying**: a small push button far away switches a larger valve close to the cylinder.',
          '**Remote control**: only a thin signal line goes to the operator.',
          '**Inverting (NOT)**: a normally open valve gives air when there is no signal, and stops when there is one.',
          '**Isolating**: it feeds a signal valve with air only during the part of the cycle where its signal is wanted.',
        ],
      },
      {
        heading: 'How much pressure it takes',
        paragraphs: [
          'The signal has to overcome the spring. In Flow simulation a pilot acts from 1.5 bar, so a signal through a long line or a throttle arrives a little late.',
        ],
      },
      ncNo('airValve32'),
      CONTROL_MODE,
      PORT_END,
    ],
    mistakes: [
      [
        'It stays switched',
        'The valve sending the signal must vent the line. A check valve in a signal line keeps the pressure in.',
      ],
    ],
    related: ['valve32button', 'and', 'or', 'timedelay'],
  },
  {
    id: 'valve52',
    title: '5/2 valve',
    category: VALVES,
    types: ['valve52', 'valve52Mono', 'valve52Cfg'],
    keywords: [
      'memory valve',
      'bistable',
      'monostable',
      'impulse valve',
      'pilot',
      'push button',
      '5/2 push button',
      'cascade',
    ],
    symbol: { type: 'valve52' },
    intro: [
      'A valve with **five ports and two positions**, made for double-acting cylinders. In each position one working port gets air while the other is exhausted: one end of the cylinder fills as the other empties.',
    ],
    ports: [
      ...PORTS_52,
      ['14', 'Pilot signal: connects 1 to 4'],
      ['12', 'Pilot signal: connects 1 to 2'],
      ['X', 'Pilot supply, only on a valve with external pilot'],
    ],
    sections: [
      {
        heading: 'The two positions',
        variants: [
          {
            title: 'Signal on 14',
            text: '1 → 4 gives air and 2 → 3 exhausts. The rod goes out. Port 5 is blocked.',
            symbol: { type: 'valve52', state: { state: 0 } },
          },
          {
            title: 'Signal on 12',
            text: '1 → 2 gives air and 4 → 5 exhausts. The rod goes in. Port 3 is blocked.',
            symbol: { type: 'valve52', state: { state: 1 } },
          },
        ],
      },
      {
        heading: 'Spring return or memory',
        paragraphs: ['The most important choice: what happens when the signal disappears?'],
        variants: [
          {
            title: 'Pilots at both ends: bistable',
            text: 'It stays where it was last switched. A short pulse is enough, and the valve remembers. Also called a memory or impulse valve.',
            symbol: { type: 'valve52Cfg', state: { left: 'air', right: 'air' } },
          },
          {
            title: 'Pilot and spring: monostable',
            text: 'It stays switched only while 14 has a signal. Then the spring returns it, also if the signal is lost by a fault.',
            symbol: { type: 'valve52Cfg', state: { left: 'air', right: 'spring' } },
          },
        ],
        compare: ['left', 'right'],
      },
      {
        heading: 'What moves the valve',
        paragraphs: [
          'Each end can have its own actuation, chosen under the picture of the valve in the inspector. The library tile "5/2 push button" is this valve with a button and a spring.',
        ],
        variants: [
          {
            title: 'Push button and spring',
            text: 'The cylinder goes out while the button is held and returns when it is released.',
            symbol: { type: 'valve52Cfg', state: { left: 'button', right: 'spring' } },
          },
          {
            title: 'Roller and spring',
            text: 'Switched by a cylinder reaching a sensor.',
            symbol: { type: 'valve52Cfg', state: { left: 'roller', right: 'spring' } },
          },
          {
            title: 'Solenoid and spring',
            text: 'Switched by an electric coil. See the page on solenoid valves.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1' },
            },
          },
          {
            title: 'Two push buttons',
            text: 'One button for each direction. The valve stays where it is between them.',
            symbol: { type: 'valve52Cfg', state: { left: 'button', right: 'button' } },
          },
        ],
        compare: ['left', 'right'],
      },
      PILOT_STAGE,
      {
        heading: 'Starts in',
        paragraphs: [
          'A bistable valve has no resting position, so you decide where it stands before the first signal. Choose the position that matches where the cylinder starts. A spring-return valve always starts at its spring.',
        ],
      },
      {
        heading: 'Flow arrows',
        paragraphs: [
          'One direction shows how the air normally goes. Both directions shows that the valve itself lets air through either way. Only the drawing differs.',
        ],
        variants: [
          {
            title: 'One direction',
            text: 'Easiest to read.',
            symbol: { type: 'valve52', state: { flowArrows: 'single' } },
          },
          {
            title: 'Both directions',
            text: 'For a valve also used with the flow reversed.',
            symbol: { type: 'valve52', state: { flowArrows: 'double' } },
          },
        ],
        compare: ['flowArrows'],
      },
      EXHAUSTS_52,
      {
        heading: '5/2 or 5/3?',
        paragraphs: [
          'A 5/2 valve always drives the cylinder one way or the other, so it can only rest at an end. To stop on the way you need the middle position of a 5/3 valve.',
        ],
      },
    ],
    mistakes: [
      [
        'The valve does not switch',
        'A bistable valve moves only if the opposite pilot is vented. While 12 has pressure, a signal on 14 does nothing. This is **signal overlap**, the most common fault in sequence circuits.',
      ],
      [
        'It switches as soon as the other signal ends',
        'Both pilots were on. When one lets go, the one that remains takes over.',
      ],
      [
        'The cylinder moves at once at start',
        'That is how it should be when 1 has pressure and the starting position calls for it. Change "Starts in" or swap the lines.',
      ],
      ['Nothing happens with internal pilot', 'There is no pressure on port 1.'],
    ],
    related: ['pilot', 'valve53', 'solenoidvalves', 'cylinderdouble', 'valve32limit'],
  },
  {
    id: 'valve53',
    title: '5/3 valve',
    category: VALVES,
    types: ['valve53Mono', 'valve53Cfg'],
    keywords: [
      'centre position',
      'center',
      'closed',
      'exhausted',
      'pressurized',
      'spring centred',
      'stop',
    ],
    symbol: { type: 'valve53Mono' },
    intro: [
      'A 5/2 valve with **a third position in the middle**. Springs on both sides centre it when no signal is on, so the cylinder can be stopped on the way and not only at its ends.',
    ],
    ports: [
      ...PORTS_52,
      ['14', 'Pilot signal: connects 1 to 4'],
      ['12', 'Pilot signal: connects 1 to 2'],
    ],
    sections: [
      {
        heading: 'How it works',
        list: [
          'Signal on 14: 1 → 4 and 2 → 3, the rod goes out.',
          'Signal on 12: 1 → 2 and 4 → 5, the rod goes in.',
          'No signal, or both at once: the springs hold the middle position.',
        ],
        after: ['The signal must stay on for the whole movement. The valve has no memory.'],
      },
      {
        heading: 'The middle position',
        paragraphs: [
          'This is the choice that matters. It decides what the cylinder does when nobody commands it.',
        ],
        variants: [
          {
            title: 'Closed',
            text: 'All ports blocked. Air is trapped on both sides and the cylinder stops. It gives a little, as air is compressible, and a real one drifts slowly through leakage.',
            symbol: { type: 'valve53Cfg', state: { left: 'air', right: 'air', centre: 'closed' } },
          },
          {
            title: 'Exhausted',
            text: '2 and 4 are vented. The cylinder has no force and can be moved by hand, for example when setting up. A hanging load falls.',
            symbol: { type: 'valve53Cfg', state: { left: 'air', right: 'air', centre: 'exhaust' } },
          },
          {
            title: 'Pressurized',
            text: '2 and 4 both get air. An ordinary cylinder creeps out, since the cap side has the larger area. A cylinder with a rod at both ends would stand still.',
            symbol: {
              type: 'valve53Cfg',
              state: { left: 'air', right: 'air', centre: 'pressure' },
            },
          },
        ],
        compare: ['centre'],
      },
      {
        heading: 'What moves the valve',
        paragraphs: [
          'Each end can have an air pilot, a solenoid, a push button or a roller. The centring springs are always there. Choose "5/2" under Valve in the inspector to turn it into a two-position valve.',
        ],
      },
      PILOT_STAGE,
      EXHAUSTS_52,
    ],
    mistakes: [
      [
        'Used to hold a load safely',
        'A closed centre is not a safety function. For hanging loads, real machines have locks or pilot-operated check valves at the cylinder.',
      ],
      [
        'The cylinder stops halfway',
        'The signal was too short. Keep it on, or use a bistable 5/2 valve if stopping is not needed.',
      ],
    ],
    related: ['pilot', 'valve52', 'solenoidvalves', 'cylinderdouble'],
  },
  {
    id: 'solenoidvalves',
    title: 'Solenoid valves (5/2, 5/3)',
    category: VALVES,
    types: ['valve52Solenoid', 'valve52SolenoidDouble', 'valve53Solenoid'],
    keywords: ['electro-pneumatics', 'coil', 'Y1', 'Y2', 'electric'],
    symbol: { type: 'valve52Cfg', state: { left: 'solenoid', right: 'spring', key14: 'Y1' } },
    intro: [
      'Valves switched by **an electric coil**. They join the electric control circuit to the pneumatic power circuit: the electricity decides, the air does the work.',
    ],
    ports: PORTS_52,
    sections: [
      {
        heading: 'One coil, two coils or three positions',
        variants: [
          {
            title: '5/2, one coil and spring',
            text: 'Switched only while Y1 has current. At a power failure the spring returns the valve and the cylinder goes back.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1' },
            },
          },
          {
            title: '5/2, two coils',
            text: 'Bistable: a short pulse on Y1 or Y2 is enough. At a power failure it stays where it is, and the movement is completed.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'solenoid', key14: 'Y1', key12: 'Y2' },
            },
          },
          {
            title: '5/3, two coils',
            text: 'Goes to the middle position when neither coil has current. At a power failure a closed centre stops the cylinder on the way.',
            symbol: {
              type: 'valve53Cfg',
              state: {
                left: 'solenoid',
                right: 'solenoid',
                key14: 'Y1',
                key12: 'Y2',
                centre: 'closed',
              },
            },
          },
        ],
        compare: ['left', 'right'],
      },
      {
        heading: 'Connecting the coil: the name does it',
        paragraphs: [
          'The coil on the valve and the coil in the electric diagram are the same part, drawn in two places. They belong together when they have **the same name**. Place a "Solenoid (valve coil)" in the electric circuit, name it Y1, and it drives every valve coil called Y1.',
          'A name turns red when several valve coils share it. That is allowed, but usually a slip.',
        ],
      },
      PILOT_STAGE,
      EXHAUSTS_52,
    ],
    mistakes: [
      [
        'The valve does not react',
        'The names differ, or the coil is not connected all the way from +24 V to 0 V.',
      ],
      [
        'Both coils on at once',
        'A bistable valve stays where it is. Lock the two signals out from each other, with a normally closed contact in each branch.',
      ],
    ],
    related: ['pilot', 'elecsolenoid', 'valve52', 'valve53', 'elecrelay'],
  },
];
