import type { GuideDetails, GuideDetailSection } from '../types';

const PILOT_DETAIL: GuideDetailSection = {
  heading: 'What a pilot is, and how it works',
  follows: 'Pilot: direct or pilot-operated',
  paragraphs: [
    'A **pilot** is a small amount of air that moves a larger valve. Air pressing on the spool and friction in the seals make a large valve heavy to move. Opening a hole of about one millimetre is easy, and the air through that hole can press on a piston: at 6 bar a 16 mm piston gives about 120 N.',
  ],
  list: [
    'The button, roller or coil opens the small pilot valve.',
    'Pilot air presses on the main piston, and the spool moves over.',
    'When the actuation ends, the pilot air is vented, and the spring (or the opposite pilot) can move the spool back.',
  ],
  after: [
    'With **internal** pilot the air comes from port 1, so the valve is dead without supply. With **external** pilot it comes from X. Choose external when port 1 has low, varying or throttled pressure, or vacuum. Both need at least 1.5 bar in Flow simulation. The page "Pilot control" explains more.',
  ],
};

const SPOOL_OR_POPPET: GuideDetailSection = {
  heading: 'Spool or poppet: two ways to build a valve',
  paragraphs: ['The symbol does not say how the valve is built. Two principles dominate:'],
  table: {
    head: ['', 'Spool', 'Poppet'],
    rows: [
      ['Principle', 'A grooved rod slides past the ports', 'A disc is lifted from a seat'],
      ['Travel', 'Longer', 'Very short, so fast and with high flow at once'],
      [
        'Force needed',
        'Small: the pressure is balanced',
        'Larger: the pressure holds the disc shut',
      ],
      ['Dirt', 'Sensitive', 'Tolerant'],
      ['Common as', '5/2 and 5/3', '2/2 and 3/2'],
    ],
  },
  after: [
    'The cutaway view in PneuGineer draws the directional valves as spool valves, because it is easy to see which ports are connected.',
  ],
};

const FAIL_SAFE: GuideDetailSection = {
  heading: 'NC or NO: what happens when something breaks?',
  follows: 'Normally closed or normally open',
  paragraphs: [
    'Think of a line that comes loose. With an NC valve that should give a signal, the signal never comes: the machine waits. With an NO valve that gives air all the time and is meant to **remove** it, a loose line has the same effect as pressing the valve: the machine stops.',
    'That is why start signals are normally NC and stop signals are often built so that a **lost** signal means stop.',
  ],
};

export const VALVE_DETAILS: Record<string, GuideDetails> = {
  valve32button: {
    sections: [
      {
        heading: 'The connections in each position',
        follows: 'How it works',
        table: {
          head: ['Position', 'NC valve', 'NO valve'],
          rows: [
            ['Released', '2 → 3, 1 blocked', '1 → 2, 3 blocked'],
            ['Pressed', '1 → 2, 3 blocked', '2 → 3, 1 blocked'],
          ],
        },
        after: [
          'In both cases 2 is always connected to something: either to the supply or to the exhaust. A signal line is never left with trapped air.',
        ],
      },
      FAIL_SAFE,
      {
        heading: 'Direct or indirect control',
        paragraphs: [
          '**Direct**: the push button feeds the cylinder itself. Simple, and enough for a small single-acting cylinder close to the button.',
          '**Indirect**: the button only sends a signal, and an air-piloted valve near the cylinder feeds it. Better when the cylinder is large, the distance is long, or more conditions are to be added.',
        ],
      },
      {
        heading: 'Making a short press last',
        paragraphs: [
          'The valve only gives a signal while it is held. To make the machine remember the press, let the button switch a **bistable** valve, or build a pneumatic self-holding circuit:',
        ],
        list: [
          'The start button goes through an OR valve to the pilot of a 3/2 valve.',
          'The output of that valve is led back to the other input of the OR valve and keeps it switched.',
          'A normally open stop button in the loop breaks it.',
        ],
      },
      SPOOL_OR_POPPET,
      {
        heading: 'In a real installation',
        list: [
          'Colours have meanings: green for start, red for stop. An emergency stop is red on yellow, and stays in when pressed.',
          'A start button is often recessed so that it cannot be pressed by accident.',
          'An ordinary push button valve is never an emergency stop by itself. That function has its own requirements.',
        ],
      },
    ],
    questions: [
      [
        'Why does the valve need three ports to give a signal?',
        'The third port lets the air out of the signal line when the button is released. Otherwise the signal would remain.',
      ],
      ['What is connected in a released NO valve?', '1 to 2. Port 3 is blocked.'],
      [
        'When is indirect control better?',
        'With large cylinders, long distances, or several conditions.',
      ],
    ],
  },
  valve32limit: {
    sections: [
      {
        heading: 'From position to signal',
        follows: 'Sensor key: which cylinder it stands at',
        paragraphs: [
          'The sensor on the cylinder is a **range of the stroke**, by default 0 to 2 % for A0 and 98 to 100 % for A1. While the rod is within the range, the roller is pressed. A wider range gives an earlier and longer signal.',
          'The names follow a rule: 0 for in, 1 for out. In text they are often written in small letters, a0 and a1, to tell them apart from the cylinder A.',
        ],
      },
      {
        heading: 'The three rollers compared',
        follows: 'The roller',
        table: {
          head: ['', 'Roller lever', 'One-way roller'],
          rows: [
            ['Pressed', 'From both directions', 'From one direction'],
            ['Signal', 'As long as the cam is there', 'A short pulse as the cam passes'],
            ['Place', 'At the end position', 'A little before it'],
            [
              'Confirms that the movement is complete',
              'Yes',
              'No, only that it is nearly complete',
            ],
          ],
        },
        after: [
          'The last row is the weakness of the one-way roller: the next step can start although the cylinder never quite got there. If it matters, use a cascade instead. See "Sequences and signal overlap".',
        ],
      },
      {
        heading: 'Limit valve or sensor?',
        table: {
          head: ['', 'Limit valve', 'Electric sensor'],
          rows: [
            ['Gives', 'Air', 'Current'],
            ['Contact with the machine', 'Yes, it wears', 'Usually none'],
            ['Needs electricity', 'No', 'Yes'],
            ['Suits', 'All-pneumatic machines, areas with explosion risk', 'Relay and PLC control'],
          ],
        },
      },
      FAIL_SAFE,
      {
        heading: 'Mounting it',
        list: [
          'The cam should press the roller at an angle, not straight from the front.',
          'The valve must not serve as a mechanical stop for the cylinder.',
          'Mark the direction of a one-way roller. Turned round it does nothing.',
        ],
      },
      SPOOL_OR_POPPET,
    ],
    questions: [
      ['Cylinder B is fully in. Which sensor is on?', 'B0 (b0).'],
      [
        'Why should a one-way roller not stand at the very end?',
        'The cam would stop on it and keep it pressed, and the short signal would become a long one.',
      ],
      [
        'What risk does a one-way roller bring?',
        'The next step may start before the movement is really finished.',
      ],
    ],
  },
  valve32air: {
    sections: [
      {
        heading: 'What the pilot does',
        follows: 'How much pressure it takes',
        paragraphs: [
          'The signal air presses on a small piston at the end of the spool, against the spring. The piston area is chosen so that a modest pressure is enough. The signal air never mixes with the air through the valve: it only pushes, and when the signal is vented that air goes back the way it came, through the exhaust of the valve that **sent** it.',
          'That means the signal can have another pressure than the working air, and the working air may come from another source.',
        ],
      },
      {
        heading: 'Why amplify a signal?',
        follows: 'What it is used for',
        paragraphs: [
          'A long line between push button and cylinder must be filled and emptied at every stroke, which takes time and air. With an air-piloted valve beside the cylinder, only a thin signal line has to be filled. The cylinder gets its air through a short, wide line.',
        ],
      },
      {
        heading: 'Logic with 3/2 valves',
        follows: 'What it is used for',
        table: {
          head: ['Function', 'How'],
          rows: [
            ['YES', 'NC valve, supply on 1: the output follows the signal, with fresh pressure'],
            ['NOT', 'NO valve, supply on 1: output when there is no signal'],
            ['AND', 'NC valve with signal A on the pilot and signal B on port 1'],
            [
              'INHIBIT',
              'NO valve with signal A on the pilot and B on port 1: B passes only while A is off',
            ],
            ['MEMORY', 'The output led back to the pilot through an OR valve'],
          ],
        },
      },
      FAIL_SAFE,
      SPOOL_OR_POPPET,
    ],
    questions: [
      [
        'How do you build a NOT function?',
        'A normally open valve with supply on port 1. It gives output until the pilot gets a signal.',
      ],
      [
        'Through which valve does the signal air leave?',
        'Through the exhaust of the valve that sent the signal.',
      ],
      [
        'Which electric component does it correspond to?',
        'A relay: a small signal controls a larger flow.',
      ],
    ],
  },
  valve52: {
    sections: [
      {
        heading: 'Inside the valve',
        follows: 'The two positions',
        paragraphs: [
          'A spool with thicker and thinner parts slides in a bore. The thick parts seal between the ports, and the thin parts let air pass. Moving the spool a few millimetres changes both connections at once.',
        ],
        variants: [
          {
            title: '1 → 4 and 2 → 3',
            text: 'The spool after a signal on 14.',
            symbol: { type: 'valve52', state: { state: 0 } },
            view: 'cutaway',
          },
          {
            title: '1 → 2 and 4 → 5',
            text: 'The spool after a signal on 12.',
            symbol: { type: 'valve52', state: { state: 1 } },
            view: 'cutaway',
          },
        ],
      },
      {
        heading: 'Why five ports and not four?',
        follows: 'The two positions',
        paragraphs: [
          'A 4/2 valve does the same job with one common exhaust. Two separate exhausts make the inside simpler to build, and let you throttle or silence each direction by itself. In hydraulics, where the oil must return to the tank, four ports are standard.',
        ],
      },
      {
        heading: 'Bistable: how it remembers',
        follows: 'Spring return or memory',
        paragraphs: [
          'Nothing pushes the spool when both signals are gone. Friction holds it where it is, even if the supply is turned off and on again.',
        ],
        table: {
          head: ['14', '12', 'The valve'],
          rows: [
            ['1', '0', 'Goes to 1 → 4'],
            ['0', '0', 'Stays where it is'],
            ['0', '1', 'Goes to 1 → 2'],
            ['1', '1', 'Stays where it is: the first signal wins'],
          ],
        },
        after: [
          'The last row is signal overlap. As soon as one of the signals disappears, the other takes over.',
        ],
      },
      {
        heading: 'Monostable or bistable? Think of the power failure',
        follows: 'Spring return or memory',
        table: {
          head: ['', 'Monostable (spring)', 'Bistable (memory)'],
          rows: [
            ['Signal needed', 'During the whole time', 'A short pulse'],
            ['Signal lost', 'The cylinder returns', 'The movement is completed'],
            [
              'Suits',
              'When the position of rest is the safe one',
              'Clamps that must not let go, and sequences',
            ],
            ['Position at start', 'Always known', 'Where it was last left'],
          ],
        },
      },
      {
        heading: 'The actuations one by one',
        follows: 'What moves the valve',
        table: {
          head: ['Actuation', 'What it does', 'Setting that goes with it'],
          rows: [
            [
              'Air pilot',
              'Switches when the pilot port has at least 1.5 bar (Flow) or a signal (Logic)',
              'None: connect a line',
            ],
            [
              'Solenoid',
              'Switches while a coil with the same name has current',
              'Coil name, such as Y1',
            ],
            ['Push button', 'Switches while you hold it with the mouse', 'Button symbol'],
            ['Roller', 'Switches while the chosen sensor is on', 'Sensor, such as A1'],
            ['Spring', 'Returns the valve when the other end lets go', 'None'],
          ],
        },
        after: [
          'The ends can be combined freely. Button on one side and roller on the other, for example, gives a cylinder that starts by hand and turns back by itself at its end position.',
        ],
      },
      PILOT_DETAIL,
      {
        heading: 'Throttling at the exhausts',
        follows: 'Exhaust ports 3 and 5',
        paragraphs: [
          'A throttle on port 5 slows the air from port 4. That is the cap side emptying, so it sets the speed **in**. A throttle on 3 sets the speed **out**. The result is meter-out, as with one-way flow control valves at the cylinder, but the air in the tubing also has to be emptied. With long tubes the control is better close to the cylinder.',
        ],
      },
      {
        heading: 'The valve size',
        paragraphs: [
          'Choose the valve by flow, not by the thread of its ports. Example: a 32 mm cylinder is to go out at 0.3 m/s. The piston sweeps 8.04 cm² · 30 cm/s = 241 cm³/s, or 14.5 l/min. At 7 bar absolute that is about **100 Nl/min**. Choose a valve with clear margin above that, as tubing and fittings take their share.',
        ],
      },
      SPOOL_OR_POPPET,
    ],
    questions: [
      [
        'The valve is bistable, and 12 has pressure. What happens when 14 also gets a signal?',
        'Nothing until 12 is vented. Then the valve switches.',
      ],
      [
        'Which exhaust do you throttle to slow the rod on its way out?',
        'Port 3. When the rod goes out, the rod side is emptied through 2 → 3.',
      ],
      [
        'The rod must return by itself at a power failure. Which valve?',
        'Monostable, with a spring, and connected so that its position of rest brings the rod in.',
      ],
      ['Which two connections exist after a signal on 12?', '1 → 2 and 4 → 5.'],
      [
        'Why does a valve with internal pilot not switch when the supply is off?',
        'The pilot air is taken from port 1, so there is nothing to push the spool with.',
      ],
    ],
  },
  valve53: {
    sections: [
      {
        heading: 'The connections in all three positions',
        follows: 'How it works',
        table: {
          head: ['Position', 'Connections', 'Cylinder'],
          rows: [
            ['14 actuated', '1 → 4, 2 → 3', 'Goes out'],
            ['Middle, closed', 'All blocked', 'Stops'],
            ['Middle, exhausted', '4 → 5, 2 → 3, 1 blocked', 'Free'],
            ['Middle, pressurized', '1 → 4 and 1 → 2, exhausts blocked', 'Creeps out'],
            ['12 actuated', '1 → 2, 4 → 5', 'Goes in'],
          ],
        },
      },
      {
        heading: 'Closed centre: how well does it stop?',
        follows: 'The middle position',
        paragraphs: [
          'The piston stops when the forces on both sides balance. Air is compressible, so the piston glides on for a moment, and it moves if the load changes. The faster it goes and the longer the tubes, the longer it glides. Do not expect repeatable stops closer than some millimetres. For exact positions use end stops, a brake, or an electric axis.',
          'In a real valve a little air leaks past the spool. After minutes or hours the cylinder has drifted. In the simulation nothing leaks.',
        ],
      },
      {
        heading: 'Exhausted centre: beware of the restart',
        follows: 'The middle position',
        paragraphs: [
          'Both chambers are empty. At the next signal one side fills at full speed, and there is **no air on the other side to hold back**. The exhaust throttle has nothing to throttle, and the first stroke becomes violent. Let the pressure rise slowly, or give the exhaust side air first.',
        ],
      },
      {
        heading: 'Pressurized centre: the forces',
        follows: 'The middle position',
        paragraphs: [
          'With the same pressure on both sides only the difference in area counts, and that is the area of the rod. A 12 mm rod at 6 bar gives 113 mm² · 0.6 = **68 N outwards**. If load and friction are larger, the cylinder stands still. Used with cylinders that have a rod at both ends, or where a small steady force is wanted.',
        ],
      },
      {
        heading: 'Which centre should I choose?',
        table: {
          head: ['Need', 'Centre'],
          rows: [
            ['Stop in between and stay for a while', 'Closed'],
            ['Move by hand when setting up or clearing a jam', 'Exhausted'],
            [
              'No force between fingers and machine at rest',
              'Exhausted, as part of a proper safety solution',
            ],
            ['Hold a double-rod cylinder in balance', 'Pressurized'],
            ['Soft start after a stop', 'Pressurized or closed: the chambers already hold air'],
          ],
        },
      },
      PILOT_DETAIL,
      SPOOL_OR_POPPET,
    ],
    questions: [
      [
        'What does the valve do when both pilots have pressure?',
        'The forces cancel and the springs hold the middle position.',
      ],
      ['Which centre lets you push the rod by hand?', 'Exhausted.'],
      [
        'Why does an ordinary cylinder move with a pressurized centre?',
        'The cap side has the larger area, so the force outwards wins.',
      ],
      [
        'Is a closed centre enough to hold a hanging load safely?',
        'No. Leakage or a burst tube lets it fall. Use a mechanical lock or pilot-operated check valves on the cylinder.',
      ],
    ],
  },
  solenoidvalves: {
    sections: [
      {
        heading: 'How a solenoid works',
        follows: 'One coil, two coils or three positions',
        paragraphs: [
          'Current through the coil makes a magnetic field that pulls an iron core. The core opens a passage or pushes the spool. When the current stops, a spring moves the core back.',
          'Typical data are 24 V DC and 1 to 5 W. The current is **I = P / U**: a 4.8 W coil takes 4.8 / 24 = 0.2 A.',
        ],
      },
      {
        heading: 'What the valve does when the power fails',
        follows: 'One coil, two coils or three positions',
        table: {
          head: ['Valve', 'At a power failure', 'Suits'],
          rows: [
            [
              '5/2, one coil',
              'Returns, the cylinder goes back',
              'Machines where the start position is safe',
            ],
            [
              '5/2, two coils',
              'Stays, the cylinder completes its movement',
              'Clamps that must not open',
            ],
            ['5/3, two coils', 'Centres: stop, free or pressurized', 'When movement must cease'],
          ],
        },
        after: [
          'There is no general right answer. Ask what is least dangerous for the machine at hand.',
        ],
      },
      PILOT_DETAIL,
      {
        heading: 'Why nearly all solenoid valves are pilot-operated',
        follows: 'Pilot: direct or pilot-operated',
        paragraphs: [
          'A strong magnet is large, gets hot and is expensive. With a pilot stage a coil of a watt or so is enough, and it can be driven straight from a PLC output. The drawback is the lowest working pressure: check it in the data sheet if the machine is to run at low pressure or with vacuum.',
        ],
      },
      {
        heading: 'Manual override',
        paragraphs: [
          'Real solenoid valves have a small button or screw that opens the pilot by hand. It is used to test the pneumatics without electricity. If the valve switches by hand but not by the coil, the fault is electric. If it does not switch by hand either, look at air supply and pilot.',
        ],
      },
      {
        heading: 'On a real machine',
        list: [
          'Valves are often mounted together on a **valve terminal** with common supply and exhaust, and one cable or a network connection.',
          'When a coil is switched off, it gives a voltage spike. A diode or other suppressor protects contacts and PLC outputs.',
          'A lamp in the connector shows if the coil has voltage: the first thing to look at in fault finding.',
        ],
      },
    ],
    questions: [
      [
        'A clamp must not open at a power failure. Which valve?',
        'A bistable 5/2 valve with two coils.',
      ],
      ['How much current does a 2.4 W coil take at 24 V?', '2.4 / 24 = 0.1 A.'],
      [
        'The coil lamp is lit, but the valve does not switch. What do you check?',
        'Pressure on port 1 (internal pilot) or X (external pilot), and then the manual override.',
      ],
      [
        'Why should Y1 and Y2 be locked out from each other?',
        'With both on, a bistable valve does not obey the later signal, and the machine does something other than intended.',
      ],
    ],
  },
};
