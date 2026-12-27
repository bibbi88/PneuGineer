import type { GuideEntry } from './types';

const ELECTRICAL = 'Electrical';

const NO_NC = (type: string) => ({
  heading: 'Normally open or normally closed',
  paragraphs: [
    'As with valves, "normally" means at rest. But note the words: an electric contact that is **open** does **not** conduct, while a valve that is open lets air through.',
  ],
  variants: [
    {
      title: 'Normally open (NO)',
      text: 'No connection at rest. Closes when operated. Used for start and for most signals.',
      symbol: { type, state: { normallyClosed: false, key: 'K1' } },
    },
    {
      title: 'Normally closed (NC)',
      text: 'Conducts at rest. Opens when operated. Used for stop: a broken wire then also stops the machine.',
      symbol: { type, state: { normallyClosed: true, key: 'K1' } },
    },
  ],
  compare: ['normallyClosed'],
});

const SELF_HOLDING = {
  heading: 'Self-holding: a relay that remembers',
  list: [
    'The start button energizes the coil K1.',
    'A contact K1 beside the start button closes and keeps the current on after the button is released.',
    'A normally closed stop button in the same line breaks the circuit, and K1 lets go.',
  ],
  after: [
    'This is the electric counterpart to a memory valve. Placed ahead of both, the stop button always wins.',
  ],
};

export const ELECTRICAL_ENTRIES: GuideEntry[] = [
  {
    id: 'elecsupply',
    title: '+24 V and 0 V supply',
    category: ELECTRICAL,
    types: ['elecRailPlus', 'elecRailZero'],
    keywords: ['power', 'voltage', 'rail', 'current'],
    symbol: { type: 'elecRailPlus' },
    intro: [
      'The two sides of the electric supply. Current flows from **+24 V**, through contacts and a load, to **0 V**. The circuit must be complete, or nothing happens.',
    ],
    ports: [['Terminal', 'To the contacts (+24 V) or to the loads (0 V)']],
    sections: [
      {
        heading: 'Reading an electric diagram',
        list: [
          'The +24 V line is drawn at the top and 0 V at the bottom, with one branch for each function in between.',
          'Contacts come first in the branch, and the **load** (coil, solenoid or lamp) last, next to 0 V.',
          'Contacts after each other mean AND. Contacts side by side mean OR.',
          'Lines with voltage turn amber during the simulation.',
        ],
      },
      {
        heading: 'Air and electricity stay apart',
        paragraphs: [
          'Electric terminals are dark blue and can only be connected to each other. The two worlds meet in the solenoid valve and in the sensors.',
        ],
      },
    ],
    mistakes: [
      ['Nothing works', 'The load has no connection to 0 V. Both ends are needed.'],
      [
        '+24 V straight to 0 V',
        'That is a short circuit. Here nothing burns, but in reality a fuse blows. There must always be a load in the branch.',
      ],
    ],
    related: ['eleccontact', 'elecrelay', 'elecsolenoid'],
  },
  {
    id: 'elecbutton',
    title: 'Push button (electric)',
    category: ELECTRICAL,
    types: ['elecPushButton'],
    keywords: ['NO', 'NC', 'start', 'stop', 'detent', 'latching'],
    symbol: { type: 'elecPushButton' },
    intro: [
      'A contact operated **by hand**. The bracket on the left with the dashed line shows that it is pushed.',
    ],
    ports: [['A, B', 'The two terminals. The direction does not matter.']],
    sections: [
      NO_NC('elecPushButton'),
      {
        heading: 'Detent (latching)',
        paragraphs: [
          'Without detent the button returns when you let go. With detent it stays where it is, and the next click takes it back, like a switch.',
        ],
      },
      {
        heading: 'In the simulation',
        paragraphs: [
          'Hold the mouse button on it to press. Ctrl + click keeps it pressed until you click it again.',
        ],
      },
      SELF_HOLDING,
    ],
    mistakes: [
      [
        'The cylinder turns back at once',
        'The button only gives current while it is held. Use self-holding, or a valve with two coils.',
      ],
    ],
    related: ['eleccontact', 'elecrelay', 'solenoidvalves'],
  },
  {
    id: 'eleccontact',
    title: 'Contact (relay or sensor)',
    category: ELECTRICAL,
    types: ['elecContact'],
    keywords: ['NO', 'NC', 'signal', 'K1', 'A1', 'reed switch', 'limit switch'],
    symbol: { type: 'elecContact', state: { key: 'K1' } },
    intro: [
      'A contact operated by **a signal**, not by hand. The name beside it says which: a relay coil, or a position sensor on a cylinder.',
    ],
    ports: [['A, B', 'The two terminals. The direction does not matter.']],
    sections: [
      {
        heading: 'The signal name',
        list: [
          '**K1**: the contact belongs to relay K1 and moves when its coil has current. One coil can have any number of contacts.',
          '**A1**: the contact is a sensor on cylinder A and is operated when the rod is at that position.',
          'Capital and small letters count as the same.',
        ],
      },
      NO_NC('elecContact'),
      {
        heading: 'Drawn at rest',
        paragraphs: [
          'Contacts are drawn as they are before the start. A sensor contact on A0 is drawn operated, because the cylinder is standing there.',
        ],
      },
      SELF_HOLDING,
    ],
    mistakes: [['The contact never moves', 'No coil or sensor has exactly that name.']],
    related: ['elecrelay', 'elecchangeover', 'cylinderdouble'],
  },
  {
    id: 'elecchangeover',
    title: 'Changeover contact',
    category: ELECTRICAL,
    types: ['elecChangeover'],
    keywords: ['SPDT', 'NO', 'NC', 'common'],
    symbol: { type: 'elecChangeover', state: { key: 'K1' } },
    intro: [
      'A normally closed and a normally open contact with **one common terminal**. It moves the current from one branch to the other.',
    ],
    ports: [
      ['COM (bottom)', 'The common terminal'],
      ['NC (top left)', 'Connected to COM at rest'],
      ['NO (top right)', 'Connected to COM when the signal is on'],
    ],
    sections: [
      {
        heading: 'When to use it',
        paragraphs: [
          'When exactly one of two things should be on: a green or a red lamp, or coil Y1 or Y2. The two can never be on together, as there is only one blade.',
        ],
      },
      {
        heading: 'The signal name',
        paragraphs: [
          'Works as for an ordinary contact: a relay coil such as K1, or a cylinder sensor such as A1.',
        ],
      },
    ],
    related: ['eleccontact', 'elecrelay'],
  },
  {
    id: 'elecrelay',
    title: 'Relay coil',
    category: ELECTRICAL,
    types: ['elecCoil'],
    keywords: ['K1', 'relay', 'self-holding', 'memory'],
    symbol: { type: 'elecCoil', state: { key: 'K1' } },
    intro: [
      'An electromagnet that moves contacts. When the coil has current, **every contact with the same name** switches. A relay lets one signal control several branches, and makes logic and memory possible.',
    ],
    ports: [['A, B', 'One side to the contacts, the other to 0 V']],
    sections: [
      {
        heading: 'What it is used for',
        list: [
          '**Multiplying** a signal: one sensor can control many branches.',
          '**Inverting** it, through a normally closed contact.',
          '**Remembering** it, through self-holding.',
        ],
      },
      SELF_HOLDING,
      {
        heading: 'Relay coil or solenoid?',
        paragraphs: [
          'Both are coils. A relay coil (K) moves electric contacts, a solenoid (Y) moves a valve. The inspector can change one into the other.',
        ],
        variants: [
          {
            title: 'Relay coil',
            text: 'A plain box. Named K1, K2...',
            symbol: { type: 'elecCoil', state: { key: 'K1' } },
          },
          {
            title: 'Solenoid',
            text: 'A box with a slanted line. Named Y1, Y2...',
            symbol: { type: 'elecSolenoid', state: { key: 'Y1' } },
          },
        ],
      },
    ],
    related: ['eleccontact', 'elecsolenoid', 'plc'],
  },
  {
    id: 'elecsolenoid',
    title: 'Solenoid (valve coil)',
    category: ELECTRICAL,
    types: ['elecSolenoid'],
    keywords: ['Y1', 'coil', 'magnet', 'valve'],
    symbol: { type: 'elecSolenoid', state: { key: 'Y1' } },
    intro: [
      'The coil on a solenoid valve, as it is drawn **in the electric diagram**. When it has current, the valve coil with the same name switches its valve.',
    ],
    ports: [['A, B', 'One side to the contacts, the other to 0 V']],
    sections: [
      {
        heading: 'Two symbols, one part',
        paragraphs: [
          'In reality there is only one coil, sitting on the valve. The pneumatic diagram shows it on the end of the valve, the electric diagram shows how it is connected. The name, for example **Y1**, ties them together.',
        ],
      },
    ],
    mistakes: [
      [
        'The coil has current, but the valve stands still',
        'The names differ. Or the valve is bistable and its other coil is also on.',
      ],
    ],
    related: ['solenoidvalves', 'elecrelay', 'elecsupply'],
  },
  {
    id: 'eleclamp',
    title: 'Lamp',
    category: ELECTRICAL,
    types: ['elecLamp'],
    keywords: ['indicator', 'light', 'signal lamp'],
    symbol: { type: 'elecLamp' },
    intro: [
      'Lights up when it has current. Shows the operator what the machine is doing, and is useful for **checking your own circuit**.',
    ],
    ports: [['A, B', 'One side to the contacts, the other to 0 V']],
    sections: [
      {
        heading: 'Fault finding with a lamp',
        paragraphs: [
          'Connect one beside a coil. If it lights up but nothing moves, the fault is in the names or in the pneumatics. If it stays dark, the fault is in the contacts before it.',
        ],
      },
    ],
    mistakes: [
      [
        'Lamp and coil after each other',
        'In a real circuit they share the voltage and neither gets enough. Connect them side by side.',
      ],
    ],
    related: ['elecsupply', 'eleccontact'],
  },
  {
    id: 'plc',
    title: 'PLC',
    category: ELECTRICAL,
    types: ['plc'],
    keywords: ['program', 'function block', 'I0.0', 'Q0.0', 'timer', 'counter', 'FBD'],
    symbol: { type: 'plc' },
    intro: [
      'A small industrial computer. Instead of wiring relays together, you write the logic **as a program**. The PLC reads its inputs, works through the program, sets its outputs, and starts over many times a second.',
    ],
    ports: [
      ['I0.0 – I0.3', 'Inputs: on while connected to +24 V'],
      ['Q0.0 – Q0.3', 'Outputs: give +24 V when the program sets them'],
      ['L+, M', 'The supply of the PLC itself: +24 V and 0 V'],
    ],
    sections: [
      {
        heading: 'Connecting it',
        list: [
          'L+ to +24 V and M to 0 V. Without them it does not run.',
          'Buttons and sensor contacts between +24 V and the inputs.',
          'Solenoids and lamps between the outputs and 0 V.',
        ],
      },
      {
        heading: 'Programming',
        paragraphs: [
          'Double-click the PLC to open its function block diagram. Place blocks and connect outputs to inputs. The new PLC already holds a start/stop with self-holding.',
        ],
        table: {
          head: ['Block', 'What it does'],
          rows: [
            ['AND, OR, XOR, NOT', 'Logic. XOR is on when the inputs differ.'],
            ['TON', 'On-delay: on when the input has been on for the set time'],
            ['TOF', 'Off-delay: stays on for the set time after the input has gone'],
            ['TP', 'Pulse: on for exactly the set time'],
            ['CTU, CTD', 'Counts up to a number, or down to zero'],
            ['SR, RS', 'Memory. If set and reset come together, SR stays on and RS goes off.'],
          ],
        },
      },
      {
        heading: 'PLC or relays?',
        paragraphs: [
          'A few functions are simple with relays. When there are timers, counters and many steps, the PLC wins: a change is made in the program and not with a screwdriver.',
        ],
      },
    ],
    mistakes: [
      ['Nothing happens', 'L+ or M is not connected.'],
      [
        'The program is not accepted',
        'Each output may be driven from one place only. Join the conditions with an OR block instead of using the same output twice.',
      ],
    ],
    related: ['elecrelay', 'timedelay', 'counter', 'solenoidvalves'],
  },
  {
    id: 'annotations',
    title: 'Text notes and pictures',
    category: 'Annotations',
    types: ['textAnnotation', 'picture'],
    keywords: ['comment', 'heading', 'image', 'label'],
    intro: [
      'Text and images on the drawing. They explain the circuit to the reader and **do not affect the simulation**.',
    ],
    sections: [
      {
        heading: 'What to write',
        list: [
          'What the machine does, in the order it happens. Sequences are often written as **A+ B+ B- A-**: A out, B out, B in, A in.',
          'What a valve is for, such as "Start" or "Part clamped".',
          'Settings that are not visible in the symbol: pressures and times.',
        ],
      },
      {
        heading: 'Style and size',
        paragraphs: [
          'A note can be normal text, a heading, a comment or boxed. A picture can be chosen from a file or pasted, and its width set in the inspector.',
        ],
      },
    ],
    related: ['symbols'],
  },
];
