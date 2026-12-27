import type { GuideDetails, GuideDetailSection } from '../types';

const HOLDING_DETAIL: GuideDetailSection = {
  heading: 'Self-holding, wired step by step',
  follows: 'Self-holding: a relay that remembers',
  list: [
    '+24 V to the stop button (normally closed).',
    'From stop to the start button (normally open), and from there to coil K1. The other side of K1 to 0 V.',
    'A normally open contact K1 **beside** the start button: from the point between stop and start to the point between start and coil.',
    'Another contact K1 in a branch of its own feeds the solenoid Y1.',
  ],
  after: [
    'This is called **stop-dominant**: if both are pressed, the stop wins. If the stop button instead sits in the holding branch only, the start wins. For machines, choose stop-dominant.',
    'After a power failure K1 has let go, and the machine does not start by itself when the power returns. That is an important advantage of self-holding over a switch that stays on.',
  ],
};

const CONTACT_LOGIC: GuideDetailSection = {
  heading: 'Logic with contacts',
  table: {
    head: ['Function', 'Connection'],
    rows: [
      ['AND', 'Contacts in series: all must conduct'],
      ['OR', 'Contacts in parallel: one is enough'],
      ['NOT', 'Normally closed contact'],
      ['XOR', 'Two parallel branches: A closed with B open, and A open with B closed'],
      ['Interlock', 'NC contact of the one in series with the coil of the other'],
    ],
  },
};

export const ELECTRICAL_DETAILS: Record<string, GuideDetails> = {
  elecsupply: {
    sections: [
      {
        heading: 'Voltage, current and power',
        table: {
          head: ['Quantity', 'Unit', 'In a pneumatic picture'],
          rows: [
            ['Voltage U', 'volt, V', 'Pressure difference: what drives'],
            ['Current I', 'ampere, A', 'Flow: how much passes'],
            ['Resistance R', 'ohm, Ω', 'Throttling: what holds back'],
          ],
        },
        after: [
          '**Ohm’s law**: U = R · I. **Power**: P = U · I. A 24 V coil of 4.8 W takes 0.2 A and has a resistance of 24 / 0.2 = 120 Ω.',
        ],
      },
      {
        heading: 'Why 24 V DC?',
        paragraphs: [
          'It is low enough not to be dangerous to touch under normal conditions, high enough to give reliable contacts over some length of cable, and the same all over the world. A power supply makes it from the mains voltage. The dangerous mains voltage stays inside the cabinet.',
        ],
      },
      {
        heading: 'Drawing rules',
        follows: 'Reading an electric diagram',
        list: [
          'All contacts are drawn at rest, without voltage and without anyone pressing.',
          'The branches are numbered from left to right. Control logic to the left, loads and solenoids to the right.',
          'Loads are placed in **parallel** between the lines, never in series: each must have the full 24 V.',
          'The side of the load towards 0 V has no contacts. Then a wire touching the machine frame, which is connected to 0 V, blows a fuse instead of starting something.',
        ],
      },
      CONTACT_LOGIC,
      {
        heading: 'Fault finding with a voltmeter',
        paragraphs: [
          'Measure from 0 V and move along the branch from +24 V towards the load. The fault is between the last point with 24 V and the first without. If both sides of the load have 24 V, the connection to 0 V is missing.',
        ],
      },
    ],
    questions: [
      ['What current does a 12 W load take at 24 V?', '12 / 24 = 0.5 A.'],
      ['Two contacts in series: AND or OR?', 'AND.'],
      [
        'Why are coils not connected in series?',
        'They would share the voltage, and neither would get its 24 V.',
      ],
    ],
  },
  elecbutton: {
    sections: [
      {
        heading: 'NO and NC: why stop is NC',
        follows: 'Normally open or normally closed',
        paragraphs: [
          'A stop button with an NC contact carries current all the time. Press it, or let the wire break or a terminal come loose, and the current is interrupted: the machine stops. With an NO contact, a broken wire would not be noticed until the day someone presses stop and nothing happens. This way of thinking is called **fail-safe**.',
        ],
      },
      {
        heading: 'Push button or switch?',
        follows: 'Detent (latching)',
        paragraphs: [
          'Momentary buttons are used for start and stop, together with a relay or PLC that remembers. A switch that stays put is used for **choices**, such as manual or automatic. If a switch is used for start, the machine starts by itself when the power comes back after a failure.',
        ],
      },
      HOLDING_DETAIL,
      CONTACT_LOGIC,
      {
        heading: 'Emergency stop',
        paragraphs: [
          'A red mushroom button on a yellow background, with NC contacts that are forced open and a detent that has to be released by hand. It acts through safety relays or a safety PLC, not through ordinary logic, and releasing it must never start the machine.',
        ],
      },
    ],
    questions: [
      ['Why is a stop button normally closed?', 'So that a broken wire also stops the machine.'],
      [
        'What does "stop-dominant" mean?',
        'That stop wins if start and stop are pressed at the same time.',
      ],
      [
        'What happens with a self-holding circuit after a power failure?',
        'It has let go, and must be started again.',
      ],
    ],
  },
  eleccontact: {
    sections: [
      {
        heading: 'Contact numbers',
        follows: 'The signal name',
        paragraphs: [
          'On real relays the terminals are numbered. The last digit tells the kind of contact, the first which contact it is:',
        ],
        table: {
          head: ['Numbers', 'Contact'],
          rows: [
            ['13-14, 23-24', 'Normally open (3-4)'],
            ['11-12, 21-22', 'Normally closed (1-2)'],
            ['11, 12, 14', 'Changeover: common 11, NC 12, NO 14'],
            ['A1, A2', 'The coil. A2 goes to 0 V'],
          ],
        },
        after: ['Do not mix up the terminal A1 on a coil with the sensor a1 on cylinder A.'],
      },
      {
        heading: 'Sensors on cylinders',
        table: {
          head: ['Kind', 'Reacts to', 'Remarks'],
          rows: [
            ['Limit switch', 'Touch', 'Simple, but wears'],
            ['Reed switch', 'The magnet in the piston', 'A real contact, two wires'],
            [
              'Magnetic, electronic',
              'The magnet in the piston',
              'No moving parts, usually three wires',
            ],
            ['Inductive', 'Metal', 'Short range, very durable'],
            ['Capacitive', 'Most materials', 'Also through thin plastic'],
            ['Optical', 'Light', 'Long range, sensitive to dirt'],
          ],
        },
        after: [
          'Three-wire sensors usually have brown to +24 V, blue to 0 V and black as signal. A **PNP** sensor gives +24 V on the black wire when it is on, which is the usual type in Europe. An **NPN** sensor connects it to 0 V.',
        ],
      },
      HOLDING_DETAIL,
      CONTACT_LOGIC,
      {
        heading: 'Interlocking',
        paragraphs: [
          'K1 sends the cylinder out and K2 brings it in. Put an NC contact of K2 in the branch of K1, and one of K1 in the branch of K2. Then the two can never be on at the same time, whatever is pressed.',
        ],
      },
    ],
    questions: [
      ['Which kind of contact has the terminals 13 and 14?', 'Normally open.'],
      ['Which signal name gives a contact that is on when cylinder B is out?', 'B1.'],
      [
        'How do you prevent K1 and K2 from being on together?',
        'Interlock them: an NC contact of each in the other’s branch.',
      ],
    ],
  },
  elecchangeover: {
    sections: [
      {
        heading: 'Break before make',
        follows: 'When to use it',
        paragraphs: [
          'As the blade moves over, there is a short moment when it touches neither side. The old branch is always broken before the new one closes. This is what makes the contact suitable for two things that must never be on together, such as Y1 and Y2 on a double-solenoid valve.',
        ],
      },
      {
        heading: 'Three uses of the same contact',
        list: [
          'Only COM and NO connected: an ordinary normally open contact.',
          'Only COM and NC connected: an ordinary normally closed contact.',
          'All three connected: switching between two branches.',
        ],
        after: [
          'That is why relays usually have changeover contacts: the same relay can be used everywhere.',
        ],
      },
      {
        heading: 'Example: a ready lamp',
        paragraphs: [
          'COM to +24 V, NC to a green lamp and NO to a red one. With the signal A1 the green lamp is lit while the cylinder is not fully out, and the red one when it is. A single contact shows both states, and one of the lamps is always lit. If both are dark, you know that the supply is missing.',
        ],
      },
      {
        heading: 'Two-way switching',
        paragraphs: [
          'Two changeover contacts, joined NO to NO and NC to NC, let you turn a lamp on or off from two places: the familiar staircase light. Crossing the two wires between them gives the XOR function.',
        ],
      },
    ],
    questions: [
      ['Which terminals are connected at rest?', 'COM and NC.'],
      [
        'Why can the two branches never have current at the same time?',
        'There is one blade, and it leaves one side before it reaches the other.',
      ],
      [
        'What is the number of the common terminal on a real relay?',
        '11 (or 21, 31 and so on for further contacts).',
      ],
    ],
  },
  elecrelay: {
    sections: [
      {
        heading: 'Inside the relay',
        list: [
          'Current through the coil makes the iron core magnetic.',
          'The core pulls an armature, which moves the contacts.',
          'When the current stops, a spring moves them back.',
        ],
        after: [
          'Coil and contacts have no electrical connection. The coil can be driven by 24 V while the contacts switch another voltage in another circuit.',
        ],
      },
      HOLDING_DETAIL,
      {
        heading: 'Relays in a sequence',
        paragraphs: ['In a **step sequence** each step has a relay of its own. For A+ B+ B- A-:'],
        list: [
          'K1 is set by start and a0, and holds itself. It gives A+.',
          'K2 is set by a1, but only if K1 is on. It gives B+.',
          'K3 is set by b1, but only if K2 is on. It gives B-.',
          'K4 is set by b0, but only if K3 is on. It gives A-, and releases the whole chain.',
        ],
        after: [
          'Each step needs the one before it, so signals that come at the wrong moment have no effect. Signal overlap disappears when the output of an earlier step is broken by an NC contact of a later one.',
        ],
      },
      {
        heading: 'Relay, contactor or time relay',
        table: {
          head: ['Kind', 'Use'],
          rows: [
            ['Relay', 'Control circuits, a few amperes'],
            ['Contactor', 'The same principle, built for motors and large currents'],
            [
              'Time relay',
              'Contacts that move after a delay: the electric counterpart to the time delay valve',
            ],
          ],
        },
      },
    ],
    questions: [
      [
        'Which contact holds a relay in self-holding?',
        'A normally open contact of its own, in parallel with the start button.',
      ],
      [
        'Why must a step in a relay sequence depend on the step before?',
        'So that a signal at the wrong time cannot start it.',
      ],
      [
        'Can a 24 V relay switch a circuit with another voltage?',
        'Yes. Coil and contacts are separated from each other, as long as the contacts are rated for it.',
      ],
    ],
  },
  elecsolenoid: {
    sections: [
      {
        heading: 'From current to movement',
        follows: 'Two symbols, one part',
        list: [
          'The contacts close, and the coil Y1 gets 24 V.',
          'The magnetic field pulls the core.',
          'With a **direct** valve the core moves the spool. With a **pilot-operated** one it opens a small hole, and compressed air moves the spool.',
          'The valve switches, and the cylinder starts to move.',
        ],
        after: [
          'So with a pilot-operated valve two things are needed: current in the coil **and** air pressure. See the page "Pilot control".',
        ],
      },
      {
        heading: 'Direct drive or through a relay?',
        paragraphs: [
          '**Direct**: push button straight to the solenoid. Fine for a single simple function.',
          '**Indirect**: the button controls a relay, and a relay contact controls the solenoid. Needed when the function must remember, have several conditions, or control more than one thing.',
        ],
      },
      {
        heading: 'One coil or two?',
        table: {
          head: ['Valve', 'The electric circuit must'],
          rows: [
            [
              'One coil, spring',
              'Keep Y1 on for as long as the cylinder is to stay out: self-holding',
            ],
            ['Two coils', 'Give a pulse to Y1 or Y2, and never both: interlock'],
          ],
        },
      },
      {
        heading: 'Fault finding, electric or pneumatic?',
        list: [
          'Does the lamp on the connector light up? If not, look for the fault in contacts and wiring.',
          'Does it light, but nothing clicks? The coil is probably broken.',
          'Does it click, but nothing moves? Check pressure and pilot air.',
          'Does the valve switch, but the cylinder stands still? Look at the lines, throttles and load.',
        ],
      },
    ],
    questions: [
      [
        'Which two things does a pilot-operated solenoid valve need in order to switch?',
        'Current in the coil and enough pilot pressure.',
      ],
      [
        'Why does a single-coil valve need self-holding?',
        'The coil must have current for as long as the cylinder is to stay out.',
      ],
      [
        'The coil clicks but the cylinder does not move. Is the fault electric?',
        'Probably not. Look at the air supply, pilot, lines and load.',
      ],
    ],
  },
  eleclamp: {
    sections: [
      {
        heading: 'What the colours mean',
        paragraphs: ['Indicator lamps on machines follow a common code:'],
        table: {
          head: ['Colour', 'Meaning', 'What the operator should do'],
          rows: [
            ['Red', 'Emergency, dangerous state', 'Act at once'],
            ['Yellow', 'Abnormal, something is about to go wrong', 'Watch, or step in'],
            ['Green', 'Normal', 'Nothing'],
            ['Blue', 'Action required', 'Do what is asked, for example reset'],
            ['White', 'Other information', 'Nothing in particular'],
          ],
        },
      },
      {
        heading: 'Making states visible',
        list: [
          'A lamp beside coil K1 shows if the relay is on.',
          'A lamp after a sensor contact shows if the sensor is reached.',
          'A lamp for each step shows where in the sequence the machine stopped. That is often the quickest way to find a fault.',
        ],
      },
      {
        heading: 'Lamp test',
        paragraphs: [
          'A broken lamp looks the same as one that should be off. Many machines therefore have a test button that lights all lamps, connected in parallel with each lamp’s own signal. Ordinary connections must not let the signals feed each other through the test button, so diodes or a PLC are used.',
        ],
      },
    ],
    questions: [
      [
        'Should a lamp that shows the state of a coil be in series or in parallel with it?',
        'In parallel.',
      ],
      ['Which colour shows that everything is normal?', 'Green.'],
      ['Why can a dark lamp mislead?', 'It can be broken. That is why there are lamp tests.'],
    ],
  },
  plc: {
    sections: [
      {
        heading: 'The scan cycle',
        list: [
          '**Read** all inputs and store their values.',
          '**Run** the program with the stored values.',
          '**Write** all outputs.',
          'Start over.',
        ],
        after: [
          'A round typically takes some milliseconds. An input that changes in the middle of a round is not seen until the next one, and a pulse shorter than a round may be missed.',
        ],
      },
      {
        heading: 'Addresses',
        follows: 'Connecting it',
        paragraphs: [
          '**I0.0** means input, byte 0, bit 0. **Q0.0** is an output in the same way. I and Q are the international letters. Each address is one signal that is either on (1) or off (0).',
        ],
      },
      {
        heading: 'Start and stop, explained',
        follows: 'Programming',
        paragraphs: [
          'The program in a new PLC is **Q0.0 = (I0.0 OR Q0.0) AND NOT I0.1**. Read it like this:',
        ],
        list: [
          'I0.0 is the start button. It turns Q0.0 on.',
          'Q0.0 is also an input to the OR block. Once on, the output holds itself.',
          'I0.1 is the stop button. NOT makes the program continue only while it is **off**, so here a normally open stop button is used.',
        ],
        after: [
          'With a normally closed stop button, which is the safer choice, the input is on at rest. Then the NOT must be removed: Q0.0 = (I0.0 OR Q0.0) AND I0.1. Mixing this up is one of the most common beginner’s mistakes.',
        ],
      },
      {
        heading: 'The timers over time',
        follows: 'Programming',
        table: {
          head: ['Block', 'Input comes on', 'Input goes off'],
          rows: [
            ['TON', 'Output on after the time', 'Output off at once'],
            ['TOF', 'Output on at once', 'Output off after the time'],
            [
              'TP',
              'Output on for exactly the set time',
              'Does not matter: the pulse runs to its end',
            ],
          ],
        },
        after: [
          'Compare with the time delay valve: TON is an on-delay NC valve, and TOF an off-delay NC valve.',
        ],
      },
      {
        heading: 'Counters and memories',
        follows: 'Programming',
        list: [
          '**CTU** counts up at each rising edge. The output is on when the count has reached the preset.',
          '**CTD** counts down. Load it with the preset first. The output is on when the count is zero.',
          '**SR** and **RS** are memories, like a bistable valve. They differ only when both inputs are on. RS lets the reset win, so choose it where stop must have priority.',
        ],
      },
      {
        heading: 'Programming a sequence',
        list: [
          'Write the sequence with its signals, for example A+ (a1), B+ (b1), B- (b0), A- (a0).',
          'Make a list of inputs and outputs before you start.',
          'Give each step a condition: the sensor that ends the previous step, and a memory that tells which step the machine is in.',
          'Test one step at a time, and follow the inputs and outputs in the simulation.',
        ],
      },
      {
        heading: 'Inputs and outputs in reality',
        paragraphs: [
          'Inputs take only some milliamperes and are separated from the electronics by light (optocouplers). Transistor outputs typically give 0.5 A, enough for a pilot-operated solenoid valve but not for a motor. Larger loads go through a relay or contactor.',
          'The programming languages are standardized in **IEC 61131-3**: ladder diagram (LD), function block diagram (FBD, used here), structured text (ST) and sequential function chart (SFC).',
        ],
      },
    ],
    questions: [
      [
        'What are the three parts of the scan cycle?',
        'Read inputs, run the program, write outputs.',
      ],
      [
        'A stop button is changed from NO to NC. What must be changed in the program?',
        'The NOT before that input must be removed.',
      ],
      ['Which timer keeps a fan running for 10 seconds after stop?', 'TOF.'],
      ['Set and reset come at the same time. Which memory block goes off?', 'RS: reset wins.'],
    ],
  },
  annotations: {
    sections: [
      {
        heading: 'What good documentation contains',
        follows: 'What to write',
        list: [
          'A heading and a one-sentence description of what the machine does.',
          'The sequence in short form, such as A+ B+ B- A-, and preferably a displacement-step diagram.',
          'Names for cylinders and signals that are the same in the drawing and on the machine.',
          'Set values: pressures, times, throttle settings and counts.',
          'Date, author and version. The page frame in the inspector has fields for them.',
        ],
      },
      {
        heading: 'Naming parts',
        table: {
          head: ['Letter', 'Used in this program for'],
          rows: [
            ['A, B, C', 'Cylinders'],
            ['A0, A1', 'Sensors on cylinder A'],
            ['K1, K2', 'Relay coils and their contacts'],
            ['Y1, Y2', 'Solenoids on valves'],
            ['I0.0, Q0.0', 'PLC inputs and outputs'],
          ],
        },
      },
      {
        heading: 'Notes as part of learning',
        paragraphs: [
          'Before you press Play, write down what you **expect** to happen. If something else happens, you have found either a fault in the circuit or something new to learn. Both are worth a note.',
        ],
      },
    ],
    questions: [
      ['What does A+ B+ B- A- describe?', 'A goes out, B goes out, B goes in, A goes in.'],
      [
        'Which settings should be written down since the symbol does not show them?',
        'Pressures, times and throttle settings, for example.',
      ],
    ],
  },
};
