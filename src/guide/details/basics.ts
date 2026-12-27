import type { GuideDetails, GuideEntry } from '../types';

/** Pages that came with the in-depth texts: subjects shared by many components. */
export const STUDY_ENTRIES: GuideEntry[] = [
  {
    id: 'pilot',
    title: 'Pilot control',
    category: 'Basics',
    types: [],
    keywords: ['pilot', 'internal', 'external', 'X', 'direct', 'servo', 'signal', '12', '14'],
    intro: [
      'A **pilot** is a small air signal that moves a larger valve. Instead of pushing the valve by hand or with a strong magnet, you let compressed air do the pushing, and only have to control that small amount of air.',
    ],
    sections: [
      {
        heading: 'Two uses of the word',
        list: [
          '**Air-piloted valve**: the signal comes through a line from another valve, into port 12 or 14.',
          '**Pilot-operated valve**: a button or coil on the valve itself opens a tiny built-in valve, which then lets air push the main spool.',
        ],
        after: ['The principle is the same in both: little air controls much air.'],
      },
      {
        heading: 'The three alternatives',
        variants: [
          {
            title: 'Direct',
            text: 'No pilot stage. The button, roller or coil moves the spool itself.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1', pilotSupply: 'none' },
            },
          },
          {
            title: 'Internal pilot (1)',
            text: 'The pilot stage takes its air from port 1, inside the valve.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1', pilotSupply: 'internal' },
            },
          },
          {
            title: 'External pilot (X)',
            text: 'The pilot stage gets its air through a port of its own, X.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1', pilotSupply: 'external' },
            },
          },
        ],
      },
    ],
    mistakes: [
      [
        'The coil clicks but the valve stands still',
        'With internal pilot there is no pressure on port 1. With external pilot X is not connected.',
      ],
    ],
    related: ['valve52', 'solenoidvalves', 'valve32air', 'sequences'],
  },
  {
    id: 'sequences',
    title: 'Sequences and signal overlap',
    category: 'Basics',
    types: [],
    keywords: ['A+ B+', 'cascade', 'signal overlap', 'step', 'displacement diagram', 'group'],
    intro: [
      'A **sequence** is a chain of movements where each one starts the next. It is written with the letter of the cylinder and a sign: **A+** is cylinder A going out, **A-** is cylinder A going in. The sequence A+ B+ B- A- could be: clamp, drill, withdraw the drill, release.',
    ],
    sections: [
      {
        heading: 'How one step starts the next',
        paragraphs: [
          'At each end position a limit valve reports that the movement is done. Its signal switches the valve for the next movement. **a0** means that cylinder A is in, **a1** that it is out.',
        ],
      },
      {
        heading: 'Signal overlap',
        paragraphs: [
          'A bistable valve can only switch if the opposite pilot has been vented. If the old signal is still there when the new one arrives, the valve stays put and the sequence stops. That is signal overlap.',
        ],
      },
    ],
    mistakes: [
      [
        'The sequence stops at the same place every time',
        'Look at the valve that should have switched. If it has pressure on both pilots, you have found the overlap.',
      ],
    ],
    related: ['valve32limit', 'valve52', 'timedelay', 'elecrelay'],
  },
];

export const GLOSSARY_ENTRY: GuideEntry = {
  id: 'glossary',
  title: 'Glossary',
  category: 'Basics',
  types: [],
  keywords: ['words', 'terms', 'definitions', 'dictionary'],
  intro: ['Words used in this guide and in pneumatics in general.'],
  sections: [
    {
      heading: 'Valves and signals',
      table: {
        head: ['Word', 'Meaning'],
        rows: [
          ['Actuate', 'To act on a valve or contact so that it leaves its position of rest'],
          ['Bistable', 'Has two stable positions and stays in the latest one: a memory'],
          ['Monostable', 'Has one stable position and returns to it, usually by a spring'],
          ['Pilot', 'A small air signal that moves a larger valve'],
          ['Poppet', 'A disc or cone that closes against a seat'],
          ['Spool', 'A grooved rod that slides in a bore and connects different ports'],
          ['Solenoid', 'An electric coil that moves an iron core'],
          ['Signal overlap', 'Two opposite signals to the same valve at the same time'],
          ['Vent', 'To let the air out to the atmosphere'],
        ],
      },
    },
    {
      heading: 'Air and flow',
      table: {
        head: ['Word', 'Meaning'],
        rows: [
          ['ANR', 'Reference state for stated air volumes: 20 °C, 1 bar absolute, 65 % humidity'],
          [
            'Gauge pressure',
            'Pressure above the atmosphere. This is what a pressure gauge shows, and what is meant by "6 bar"',
          ],
          ['Absolute pressure', 'Pressure above vacuum: gauge pressure plus about 1 bar'],
          [
            'Choked flow',
            'Flow that has reached the speed of sound in the narrowest place and cannot grow further',
          ],
          ['Nl/min', 'Normal litres per minute: flow counted as free air'],
          ['Meter-in, meter-out', 'Throttling the air on its way into, or out of, a cylinder'],
        ],
      },
    },
    {
      heading: 'Electricity',
      table: {
        head: ['Word', 'Meaning'],
        rows: [
          [
            'NO',
            'Normally open. An electric contact that does not conduct at rest, or a valve that lets air through at rest',
          ],
          [
            'NC',
            'Normally closed. A contact that conducts at rest, or a valve that blocks at rest',
          ],
          ['Load', 'The part in a branch that uses the current: coil, solenoid or lamp'],
          ['Self-holding', 'A relay that keeps itself on through one of its own contacts'],
          ['PLC', 'Programmable logic controller'],
        ],
      },
    },
  ],
  related: ['symbols', 'flowbasics'],
};

export const BASICS_DETAILS: Record<string, GuideDetails> = {
  symbols: {
    sections: [
      {
        heading: 'Working out a valve you have never seen',
        list: [
          'Count the boxes: that is the number of positions.',
          'Count the ports on **one** box: that is the number of ports.',
          'Find the box the lines are drawn to: that is the position of rest.',
          'Look at the ends: what moves the valve, and what brings it back? Two equal ends without springs mean a memory.',
          'Follow each arrow in the rest box, then in the box that becomes active. Write down which ports are connected in each position.',
        ],
        after: [
          'That table of connections is all you need to understand what the valve does in a circuit.',
        ],
      },
      {
        heading: 'Actuations in more detail',
        table: {
          head: ['Kind', 'Typical use'],
          rows: [
            [
              'Manual',
              'Start, stop and setting up. Can be spring-returned or stay where it is put (detent)',
            ],
            ['Mechanical', 'Roller, plunger or one-way roller: the machine reports its position'],
            ['Pneumatic', 'Pilot air from another valve'],
            ['Electric', 'Solenoid, controlled by contacts, relays or a PLC'],
            ['Combined', 'Coil plus pilot stage: electricity opens the pilot, air moves the valve'],
          ],
        },
      },
      {
        heading: 'Old and new port markings',
        paragraphs: [
          'Older components and drawings use letters. The numbers are easier to work with, but both are met in practice.',
        ],
        table: {
          head: ['Number', 'Letter', 'Port'],
          rows: [
            ['1', 'P', 'Supply'],
            ['2, 4', 'B, A', 'Working ports'],
            ['3, 5', 'S, R', 'Exhausts (which letter goes with which varies)'],
            ['12, 14', 'Y, Z', 'Pilot ports'],
          ],
        },
      },
      {
        heading: 'How a whole diagram is laid out',
        list: [
          'Energy flows from the bottom to the top: supply at the bottom, cylinders at the top.',
          'In between come signal valves, then logic, then the main directional valves, then speed control.',
          'A limit valve is drawn in the signal row, not at the cylinder. A mark at the cylinder, such as a1, shows where it really stands.',
          'Name parts so that signal and cylinder belong together: a0 and a1 at cylinder A.',
        ],
      },
      {
        heading: 'Which standards?',
        list: [
          '**ISO 1219-1**: graphic symbols. **ISO 1219-2**: how circuit diagrams are drawn.',
          '**ISO 11727**: identification of ports and control mechanisms.',
          '**IEC 60617**: symbols for electric diagrams.',
        ],
      },
    ],
    questions: [
      [
        'A symbol has three boxes and each box has five ports. What is the valve called?',
        'A 5/3 valve: five ports, three positions.',
      ],
      [
        'What does the number 14 on a pilot port tell you?',
        'That a signal there connects port 1 to port 4.',
      ],
      [
        'How can you see that a valve has a memory?',
        'It has the same kind of actuation at both ends and no return spring.',
      ],
      [
        'Why is a limit valve at a0 often drawn actuated?',
        'The diagram shows the machine before start, and the cylinder is then standing on that valve.',
      ],
    ],
  },
  flowbasics: {
    sections: [
      {
        heading: 'Gauge and absolute pressure',
        follows: 'Pressure and force',
        paragraphs: [
          'The air around us already presses with about 1 bar. A gauge shows the pressure **above** that. "6 bar" is therefore 7 bar absolute, counted from vacuum.',
          'Use gauge pressure for **force**, since the atmosphere presses on the other side of the piston too. Use absolute pressure for **volume and flow**, because there it is the total amount of air that counts.',
        ],
        table: {
          head: ['Unit', 'Relation'],
          rows: [
            ['1 bar', '100 000 Pa = 0.1 MPa = 100 kPa'],
            ['1 bar', '0.1 N/mm² = 10 N/cm²'],
            ['1 bar', 'about 14.5 psi'],
          ],
        },
      },
      {
        heading: 'Boyle’s law',
        follows: 'Pressure and force',
        paragraphs: [
          'At constant temperature **p₁ · V₁ = p₂ · V₂**, with absolute pressures. Press air into half the volume and the absolute pressure doubles.',
          'Example: 10 litres of free air (1 bar absolute) are pressed into a 2 litre tank that was empty of air. The pressure becomes 1 · 10 / 2 = 5 bar absolute, so the gauge shows 4 bar.',
        ],
      },
      {
        heading: 'Choked flow, step by step',
        follows: 'Flow rating: C and b',
        paragraphs: [
          'Take a valve with 6 bar before it and slowly lower the pressure after it. At first the flow grows. When the air in the narrowest place reaches the **speed of sound**, it cannot grow any more.',
          'With b = 0.3 that happens when the absolute pressure after the valve is below 0.3 · 7 = 2.1 bar absolute, or 1.1 bar on the gauge. The flow is then simply **q = C · p₁**, with p₁ absolute.',
          'Example: C = 0.6 at 6 bar gives 0.6 · 7 = 4.2 dm³/s, or 252 Nl/min. The same valve passes about 153 Nl/min with 6 bar before and 5 bar after it, which is the figure a data sheet would call its nominal flow.',
        ],
      },
      {
        heading: 'Several restrictions in a row',
        follows: 'Flow rating: C and b',
        paragraphs: [
          'Valve, fittings, tubing and throttle sit one after the other, and all of them resist. Two equal restrictions in series pass roughly 70 % of what one does. A big valve does not help if the fitting at the cylinder is small: always look for the narrowest place.',
        ],
      },
      {
        heading: 'Calculating air consumption',
        follows: 'Air consumption',
        paragraphs: [
          'For a double-acting cylinder, one cycle uses **(cap volume + rod volume) · absolute pressure**.',
        ],
        list: [
          'Bore 32 mm, rod 12 mm, stroke 100 mm, 6 bar.',
          'Cap side: 8.04 cm² · 10 cm = 80.4 cm³. Rod side: 6.91 cm² · 10 cm = 69.1 cm³.',
          'Together 149.5 cm³ = 0.15 l. Times 7 bar absolute: **1.05 Nl for each cycle**.',
          'At 20 cycles a minute that is about 21 Nl/min. The tubing between valve and cylinder is filled and emptied each time as well.',
        ],
        after: [
          'Compressed air is an expensive form of energy: most of the electricity used by the compressor becomes heat. Lower pressure where full force is not needed, short tubes and sealed leaks save money at once.',
        ],
      },
      {
        heading: 'How the simulation calculates',
        list: [
          'Every line and cylinder chamber is a volume with its own pressure. A drawn line counts as 4 mm tubing, and a longer line holds more air.',
          'Between the volumes air flows according to ISO 6358, using C and b.',
          'The piston is driven by the pressures on both sides, minus friction and load, and has to accelerate its mass.',
          'Logic mode skips all this: a line either has pressure or not. Use Logic to understand the function and Flow to understand the behaviour.',
        ],
      },
    ],
    questions: [
      ['A gauge shows 5 bar. What is the absolute pressure?', 'About 6 bar.'],
      [
        'Which piston force does a 50 mm cylinder have at 6 bar, without losses?',
        'Area π · 25² = 1963 mm². At 0.6 N/mm² that gives about 1180 N.',
      ],
      [
        'The cylinder is strong enough but too slow. Should you raise the pressure?',
        'No. Look for the narrowest place and increase the flow: valve, fittings, tubing or throttle setting.',
      ],
      [
        'Why does flow stop growing although the pressure after the valve keeps falling?',
        'It is choked: the air has reached the speed of sound in the narrowest place.',
      ],
    ],
  },
  pilot: {
    sections: [
      {
        heading: 'Why a pilot is needed',
        follows: 'Two uses of the word',
        paragraphs: [
          'The pressure in a valve presses on its moving parts, and seals add friction. The larger the passages, the more force it takes to move them.',
          'An example with a valve disc that is held shut by 6 bar: a 1 mm opening presses with about 0.5 N, a 6 mm opening with about 17 N. A small coil easily manages the first but not the second.',
          'So let the coil open the 1 mm hole. The air through it presses on a piston. At 6 bar a 16 mm piston gives about 120 N, more than enough to move the main spool. The coil can be small, stay cool and use only a watt or so.',
        ],
      },
      {
        heading: 'What happens, step by step',
        follows: 'Two uses of the word',
        list: [
          'At rest the small pilot valve is closed. The space behind the main piston is vented, and the spring holds the main spool in its position of rest.',
          'The button is pressed, or the coil gets current. The pilot valve opens.',
          'Pilot air fills the space behind the main piston and moves the spool against the spring. The main valve has switched.',
          'The button is released. The pilot valve closes and vents that space, and the spring pushes the spool back.',
        ],
        after: [
          'Two movements instead of one means that a pilot-operated valve is slightly slower than a direct one, usually by some milliseconds.',
        ],
      },
      {
        heading: 'Choosing between the three',
        table: {
          head: ['', 'Direct', 'Internal pilot', 'External pilot'],
          rows: [
            ['Pilot air from', 'None needed', 'Port 1', 'Port X'],
            ['Works without pressure on 1', 'Yes', 'No', 'Yes, if X has pressure'],
            ['Force from button or coil', 'Large', 'Small', 'Small'],
            ['Extra line', 'No', 'No', 'Yes'],
            [
              'Typical use',
              'Small valves, low pressure, vacuum',
              'Most standard valves',
              'Low or varying working pressure, vacuum, throttled supply',
            ],
          ],
        },
      },
      {
        heading: 'When internal pilot fails',
        list: [
          'The valve works with vacuum or very low pressure, so there is nothing on port 1 that can push.',
          'The supply is throttled or the tubing too thin. When the cylinder starts to move, the pressure on 1 drops, and the valve can hesitate or fall back.',
          'The supply is used "backwards", with pressure on another port than 1.',
        ],
        after: [
          'In all these cases, choose external pilot and feed X from a stable supply ahead of the throttle or pressure regulator.',
        ],
      },
      {
        heading: 'Pilot pressure',
        paragraphs: [
          'Data sheets give a lowest pilot pressure, often around 1.5 to 3 bar. Below it the spool may stop halfway or not move. In Flow simulation PneuGineer uses 1.5 bar for all pilots. In Logic mode a signal is simply on or off.',
          'A valve with a pilot at both ends needs only a short pulse, but the pulse must last until the spool has travelled all the way.',
        ],
      },
      {
        heading: 'How it looks in the symbol',
        list: [
          'An open triangle on the end of the valve: air acts there.',
          'A coil or button box with a smaller triangle box beside it: the actuation opens a pilot stage, and air moves the valve.',
          'A dashed line to a port marked X: external pilot supply.',
          'Dashed lines in the diagram: pilot signals between valves.',
        ],
      },
    ],
    questions: [
      [
        'What is the difference between an air-piloted and a pilot-operated valve?',
        'The air-piloted one gets its signal through a line from another valve. The pilot-operated one has a small built-in valve, opened by its own button, roller or coil.',
      ],
      [
        'A valve controls vacuum. Which pilot should it have?',
        'External. There is no pressure on the working ports that could move the spool.',
      ],
      [
        'Why can a coil of about one watt control a large valve?',
        'It only opens a tiny passage. The force that moves the spool comes from the compressed air.',
      ],
      [
        'The valve sometimes falls back when the cylinder starts. What do you suspect?',
        'Internal pilot and a weak supply: the pressure on port 1 drops when the cylinder draws air.',
      ],
    ],
  },
  sequences: {
    sections: [
      {
        heading: 'From a wish to a diagram',
        follows: 'How one step starts the next',
        list: [
          'Write the sequence: A+ B+ B- A-.',
          'Note which signal ends each step: A+ ends with a1, B+ with b1, B- with b0, A- with a0.',
          'Each end signal starts the next step: a1 starts B+, b1 starts B-, b0 starts A-.',
          'The last signal, a0, together with the start button, starts A+ again. That is an AND condition.',
          'Check every memory valve for signal overlap before you build.',
        ],
      },
      {
        heading: 'Finding the overlap on paper',
        paragraphs: [
          'Follow A+ B+ B- A- and write down which limit valves are pressed at the start of each step:',
        ],
        table: {
          head: ['Step', 'Started by', 'Opposite signal still on?'],
          rows: [
            ['A+', 'Start and a0', 'Yes: b0 is on, and asks for A-'],
            ['B+', 'a1', 'No: b1 is off'],
            ['B-', 'b1', 'Yes: a1 is still on, and asks for B+'],
            ['A-', 'b0', 'No, if the start button has been released: a0 is off'],
          ],
        },
        after: [
          'A quick rule: if a cylinder’s + and - stand **next to each other** in the sequence, as in B+ B-, there will be overlap. Remember that the last step is followed by the first: here A- is followed by A+.',
          'Compare with A+ B+ A- B-. There no letter is followed by itself, and the sequence works with ordinary roller valves.',
        ],
      },
      {
        heading: 'Ways to remove the overlap',
        table: {
          head: ['Method', 'How', 'Good and bad'],
          rows: [
            [
              'One-way roller',
              'Pressed just before the end position, in one direction only',
              'Cheap, but the signal is short and the place must be exact',
            ],
            [
              'Pulse from a timer',
              'A normally open time delay valve cuts the signal off after a moment',
              'Easy to add, but depends on time and not on what really happened',
            ],
            [
              'Cascade',
              'Limit valves get their air from group lines, and only one group has air at a time',
              'Reliable. The usual method for pneumatic sequences',
            ],
            [
              'Relays or PLC',
              'Steps are remembered electrically, and each step switches off the previous one',
              'Easy to change. The usual method today',
            ],
          ],
        },
      },
      {
        heading: 'The cascade method',
        paragraphs: [
          'Divide the sequence into **groups** where no letter occurs twice. A+ B+ B- A- becomes two groups: **I: A+ B+** and **II: B- A-**. Two groups need one bistable 5/2 valve as group valve: 4 feeds line I, 2 feeds line II.',
        ],
        list: [
          'Start and a0 switch the group valve to line I. Line II is vented.',
          'Line I sends A out directly. Limit valve a1, fed from line I, then sends B out.',
          'b1 switches the group valve to line II. Line I is vented, so the signal from a1 disappears even though the valve is still pressed.',
          'Line II takes B in directly. Limit valve b0, fed from line II, then takes A in.',
        ],
        after: [
          'The trick is that a pressed limit valve gives no signal when its supply is gone. b1 and a0 switch the group valve, and each is needed only in the group that is ending.',
        ],
      },
      {
        heading: 'Displacement-step diagram',
        paragraphs: [
          'Draw one row for each cylinder, with the steps along the bottom. The line goes up when the rod goes out and down when it goes in. The diagram shows at once what happens in which order, and where a limit valve has to react. Diagrams in the toolbar draws the same thing from the running simulation, against time.',
        ],
      },
    ],
    questions: [
      [
        'Will A+ A- B+ B- have signal overlap?',
        'Yes. Both A+ A- and B+ B- stand next to each other.',
      ],
      ['How many groups does A+ B+ B- A- need in a cascade?', 'Two: A+ B+ and B- A-.'],
      [
        'Why does a cascade work although the limit valve is still pressed?',
        'Its supply comes from a group line that has been vented, so it has no air to pass on.',
      ],
      ['What does a1 mean?', 'The sensor or limit valve that is on when cylinder A is fully out.'],
    ],
  },
};
