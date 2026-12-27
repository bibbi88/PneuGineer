import type { GuideDetails, GuideDetailSection } from '../types';

/**
 * Further study material, added after each page's other in-depth sections: calculations, what
 * to look for in a data sheet, fault finding, and an exercise to build.
 */

function faults(...rows: Array<[sign: string, cause: string, check: string]>): GuideDetailSection {
  return {
    heading: 'Fault finding',
    table: { head: ['What you see', 'Likely cause', 'What to check'], rows },
  };
}

function dataSheet(...list: string[]): GuideDetailSection {
  return { heading: 'Reading the data sheet', list };
}

function exercise(task: string, steps: string[], result: string): GuideDetailSection {
  return { heading: 'Exercise', paragraphs: [task], list: steps, after: [`**Result:** ${result}`] };
}

export const MORE_DETAILS: Record<string, GuideDetails> = {
  // ------------------------------------------------------------------ basics
  symbols: {
    sections: [
      {
        heading: 'Three symbols read aloud',
        table: {
          head: ['You see', 'You say'],
          rows: [
            [
              'Two boxes, three ports, a button on the left, a spring on the right',
              'Push button operated 3/2 valve with spring return',
            ],
            [
              'Two boxes, five ports, a slanted coil symbol at each end',
              '5/2 solenoid valve with two coils: a memory valve',
            ],
            [
              'Three boxes, five ports, springs at both ends, only T marks in the middle box',
              '5/3 valve with closed centre, centred by springs',
            ],
          ],
        },
        after: [
          'Always in the same order: number of ports, number of positions, what moves it, what brings it back.',
        ],
      },
      {
        heading: 'What the symbol does not tell',
        list: [
          'How large the valve is, or how much air it lets through',
          'Whether it is a spool or a poppet valve',
          'Where the ports sit on the real body',
          'What happens for a moment while it moves from one position to the other',
          'The pressure and temperature it can stand',
        ],
        after: ['All of that is in the data sheet. The symbol describes the **function** only.'],
      },
      {
        heading: 'Mistakes in drawings',
        list: [
          'The lines are connected to the wrong box. They belong to the box that is active at rest.',
          'A limit valve that is pressed at the start is drawn as if it were not.',
          'The arrow is read as the only way the air can go. It shows the normal direction; in most spool valves air can pass both ways.',
          'Port 2 and 4 are mixed up, so the cylinder starts in the wrong position.',
        ],
      },
      exercise(
        'Draw this valve on paper before you look: 5/2, roller on the left, spring on the right, internal pilot.',
        [
          'Draw two squares side by side. Mark 4 and 2 above and 5, 1, 3 below the right one, which is active at rest.',
          'In the right square: an arrow 1 → 2, an arrow 4 → 5, a T at 3.',
          'In the left square: an arrow 1 → 4, an arrow 2 → 3, a T at 5.',
          'Add the roller with a small pilot box on the left, and the zigzag spring on the right.',
        ],
        'open the page "5/2 valve", choose the same settings under "Set up the valve" and compare.',
      ),
    ],
    questions: [
      [
        'Which box do the port numbers belong to?',
        'The one that is active at rest. The other box shows the connections after switching.',
      ],
      [
        'Can you see from the symbol whether a valve is big enough?',
        'No. It shows only the function. The flow rating is in the data sheet.',
      ],
    ],
  },
  flowbasics: {
    sections: [
      {
        heading: 'Units you will meet',
        table: {
          head: ['Quantity', 'Units', 'Good to remember'],
          rows: [
            ['Pressure', 'bar, MPa, kPa, psi', '1 bar = 0.1 MPa = 100 kPa = 14.5 psi'],
            ['Force', 'N', 'The weight of 1 kg is about 9.81 N'],
            ['Flow', 'l/min, Nl/min, dm³/s', '1 dm³/s = 60 l/min'],
            ['Area', 'mm², cm²', '1 cm² = 100 mm²'],
          ],
        },
        after: [
          '1 bar = 0.1 N/mm² is the most useful of them all: it gives newtons directly from mm².',
        ],
      },
      {
        heading: 'From C to a flow you can picture',
        paragraphs: [
          'When the flow is choked, it is simply **C · absolute pressure before the restriction**. A valve with C = 0.6 at 6 bar (7 bar absolute) lets through 0.6 · 7 = 4.2 dm³/s, or about 250 l/min of free air.',
          'Older data sheets give **Qn** instead: the flow at 6 bar before and 5 bar after the valve. For a typical valve Qn in l/min is roughly 250 · C. The same valve then has a Qn of about 150 l/min. The two figures describe one valve under two different conditions.',
        ],
      },
      {
        heading: 'The tubing counts too',
        paragraphs: [
          'A tube with 4 mm inside diameter holds 12.6 cm³ per metre. Two metres hold 25 cm³. A 32 mm cylinder with 100 mm stroke holds 80 cm³. The tube thus adds more than 30 % to the air that has to be filled in every stroke, and none of it does any work.',
        ],
        list: [
          'Keep the tubing between valve and cylinder short.',
          'Do not choose it much larger than needed: the volume grows with the square of the diameter.',
          'Too thin tubing holds the flow back instead. The right size is a compromise.',
        ],
      },
      {
        heading: 'Heat and cold',
        paragraphs: [
          'Air that is compressed gets hot, and air that expands gets cold. That is why the compressor needs cooling, why an exhaust port can feel ice cold, and why moisture in the air may freeze there. The simulation leaves temperature out.',
        ],
      },
      exercise(
        'How many litres of free air does a 40 mm cylinder with a 16 mm rod and 200 mm stroke use for one double stroke at 6 bar?',
        [
          'Cap side: area 1257 mm² · 200 mm = 251 cm³.',
          'Rod side: (1257 − 201) mm² · 200 mm = 211 cm³.',
          'Together 462 cm³, or 0.462 litres at pressure.',
          'Multiply by the absolute pressure, 7 bar.',
        ],
        '3.2 litres. At 15 double strokes a minute that is about 49 l/min. Build it in Flow simulation with a flow meter and compare.',
      ),
    ],
    questions: [
      ['What is 0.6 MPa in bar?', '6 bar.'],
      [
        'A valve has C = 0.3. What is the choked flow at 6 bar?',
        '0.3 · 7 = 2.1 dm³/s, or 126 l/min of free air.',
      ],
      [
        'Why does a longer tube cost air?',
        'It is filled and emptied in every stroke without doing work.',
      ],
    ],
  },
  pilot: {
    sections: [
      {
        heading: 'How much force the pilot gives',
        paragraphs: [
          'Force is pressure times area here as well. On a pilot piston of 16 mm, with an area of 201 mm²:',
        ],
        table: {
          head: ['Pilot pressure', 'Force on the spool'],
          rows: [
            ['1.5 bar', '30 N'],
            ['3 bar', '60 N'],
            ['6 bar', '121 N'],
          ],
        },
        after: [
          'A small coil pulls with a few newtons at most. The pilot stage thus multiplies the force many times over. The price is that the valve needs air, and that it switches a little later.',
        ],
      },
      {
        heading: 'The spring and the pilot share the work',
        paragraphs: [
          'In a monostable valve the pilot must first overcome the spring, and then the friction. That is why it needs a certain lowest pressure. A bistable valve has only the friction to overcome, and can often switch at a lower pressure.',
          'When the pilot disappears, the spring has to move the spool alone. If the spool sticks because of dirt or dried grease, the valve may switch well but return slowly, or not at all.',
        ],
      },
      faults(
        [
          'The coil clicks but the valve does not switch',
          'No pilot air',
          'Pressure on 1, or on X with external pilot',
        ],
        [
          'The valve switches at rest but not while the cylinder moves',
          'Pressure on 1 sags',
          'Throttle or thin tube before port 1',
        ],
        [
          'The valve switches but does not return',
          'The pilot is not vented',
          'The exhaust of the valve that gave the signal',
        ],
        [
          'The valve switches slowly',
          'Low pilot pressure or a long signal line',
          'Pressure at the pilot port during switching',
        ],
      ),
      exercise(
        'Show the weakness of internal pilot.',
        [
          'Place a 5/2 valve with a push button and spring, internal pilot, and a double-acting cylinder.',
          'Put a pressure reducing valve between the source and port 1, set to 1 bar.',
          'Choose Flow simulation and press the button.',
          'Change the valve to external pilot, and connect X straight to a source at 6 bar.',
        ],
        'with internal pilot nothing happens, as 1 bar is less than the 1.5 bar the pilot needs. With external pilot the valve switches, and the cylinder moves with low force.',
      ),
    ],
    questions: [
      ['How large is the force of 3 bar on a 16 mm pilot piston?', '0.3 · 201 = 60 N.'],
      [
        'Why can a bistable valve often switch at a lower pilot pressure than a monostable one?',
        'It has no spring to overcome, only friction.',
      ],
    ],
  },
  sequences: {
    sections: [
      {
        heading: 'Writing a sequence down',
        paragraphs: [
          'Cylinders have capital letters, and + means out, − means in. The end positions are written in small letters: a0 is A fully in, a1 is A fully out.',
        ],
        table: {
          head: ['Step', 'Movement', 'Started by'],
          rows: [
            ['1', 'A+ (clamp)', 'Start button AND a0 AND b0'],
            ['2', 'B+ (drill)', 'a1'],
            ['3', 'B− (drill back)', 'b1'],
            ['4', 'A− (release)', 'b0'],
          ],
        },
        after: [
          'The table is the whole program. Each movement ends by reaching a sensor, and that sensor starts the next one.',
        ],
      },
      {
        heading: 'Does it overlap? A quick test',
        paragraphs: [
          'Write the letters without signs and divide the row in the middle: A B | B A. If the two halves do **not** have the letters in the same order, there is signal overlap somewhere. Here B goes out and straight back, while a1, which sent it out, is still there.',
          'In A+ B+ A− B− the row is A B | A B. The halves are alike, and the sequence can be built with plain limit valves and memory valves.',
        ],
      },
      {
        heading: 'Dividing into cascade groups',
        list: [
          'Write the sequence: A+ B+ B− A−.',
          'Start from the left and draw a line just before a letter would occur a second time: A+ B+ / B− A−.',
          'Each part is a group with its own air supply. Here there are two.',
          'Only one group has air at a time, so signals from the other group cannot be in the way.',
          'One memory valve for each border between groups decides which of them has air.',
        ],
      },
      {
        heading: 'Stop, emergency stop and restart',
        list: [
          'Stop after the cycle: block the start signal, and let the current cycle finish.',
          'Stop at once: decide for each cylinder whether it should stay, return or become free. A clamp should usually keep its grip.',
          'Restart: the machine must first get back to its starting position, often by a separate reset sequence.',
        ],
        after: [
          'Decide this before you draw the circuit. It often settles which valves you choose.',
        ],
      },
      faults(
        [
          'The sequence stops at a step',
          'The signal for the next step is missing',
          'The sensor that should have ended the step',
        ],
        [
          'A cylinder does not return',
          'Signal overlap',
          'Both pilot ports: do they have pressure at the same time?',
        ],
        [
          'Steps come in the wrong order',
          'Two sensors swapped',
          'The sensor names against the table',
        ],
        [
          'It works slowly but not fast',
          'Signals too short, or lines too long',
          'One-way rollers and long pilot lines',
        ],
      ),
    ],
    questions: [
      [
        'Does A+ B+ A− B− have signal overlap?',
        'No. Both halves have the letters in the same order: A B | A B.',
      ],
      ['How many groups does A+ B+ B− A− need in a cascade?', 'Two: A+ B+ and B− A−.'],
      ['Which signal starts step 3 in A+ B+ B− A−?', 'b1: B has reached its outer end position.'],
    ],
  },

  glossary: {
    sections: [
      {
        heading: 'Valves and cylinders, further words',
        table: {
          head: ['Word', 'Meaning'],
          rows: [
            ['Bore', 'The inside diameter of the cylinder tube, the same as the piston diameter'],
            ['Cushioning', 'Braking of the piston just before its end position'],
            [
              'Manual override',
              'A small button on a solenoid valve for switching it without current',
            ],
            ['Silencer', 'A porous part on the exhaust that lowers the noise'],
            ['Valve terminal', 'Several valves on one block with shared supply and exhaust'],
            ['Buckling', 'When a long rod under pressure bends sideways'],
            ['Double stroke', 'Out and back again'],
          ],
        },
      },
      {
        heading: 'Air and flow, further words',
        table: {
          head: ['Word', 'Meaning'],
          rows: [
            [
              'Dew point',
              'The temperature at which the water in the air starts to fall out as drops',
            ],
            ['Hysteresis', 'The difference between the value where something switches on and off'],
            ['Pressure drop', 'The pressure that is lost when air flows through something'],
            ['Qn', 'Flow through a valve at 6 bar before and 5 bar after it, in l/min'],
            ['Relieving', 'Of a regulator: lets out air if the pressure after it is too high'],
            ['Stick-slip', 'Jerky movement, when the friction at rest is higher than in motion'],
            ['Soft start', 'Letting the pressure rise slowly when a machine is turned on'],
          ],
        },
      },
      {
        heading: 'Control and electricity, further words',
        table: {
          head: ['Word', 'Meaning'],
          rows: [
            ['Contact bounce', 'Several short pulses when a contact closes'],
            ['Duty cycle', 'The share of the time that a coil may be on. 100 % means always'],
            [
              'Edge',
              'The moment when a signal changes: rising from off to on, falling from on to off',
            ],
            ['Fail-safe', 'Built so that a fault leads to the safe state'],
            ['Interlock', 'A connection that prevents two things from being on at once'],
            ['Scan', 'One round in a PLC: read inputs, run the program, write outputs'],
            ['Step chain', 'A sequence where each step has its own memory, and only one is active'],
            ['Stop-dominant', 'Stop wins if start and stop come at the same time'],
            ['Truth table', 'A table with the output for every combination of inputs'],
          ],
        },
      },
      {
        heading: 'Letters and symbols in formulas',
        table: {
          head: ['Letter', 'Quantity', 'Unit'],
          rows: [
            ['p', 'Pressure', 'bar, or N/mm² in force calculations'],
            ['F', 'Force', 'N'],
            ['A', 'Area', 'mm²'],
            ['D, d', 'Bore and rod diameter', 'mm'],
            ['s', 'Stroke or distance', 'mm or m'],
            ['v', 'Speed', 'm/s'],
            ['C, b', 'Flow rating and critical pressure ratio of a valve', 'dm³/(s·bar), no unit'],
            ['U, I, R, P', 'Voltage, current, resistance, power', 'V, A, Ω, W'],
          ],
        },
      },
    ],
    questions: [
      [
        'What is the difference between a poppet valve and a spool valve?',
        'A poppet valve seals against a seat; in a spool valve a sliding part covers and uncovers the ports.',
      ],
      [
        'What does fail-safe mean? Give an example.',
        'That a fault leads to the safe state. A stop button with an NC contact also stops the machine if its wire breaks.',
      ],
      ['Which quantity has the unit dm³/(s·bar)?', 'The flow rating C.'],
    ],
  },

  // ------------------------------------------------------------------ source and actuators
  source: {
    sections: [
      {
        heading: 'What compressed air costs',
        paragraphs: [
          'Compressed air is one of the most expensive forms of energy in a factory. Most of the electricity a compressor uses turns into heat, and only a small part, often said to be 10 to 15 %, does useful work at the cylinder. That is why leaks, too high pressure and unnecessary blowing are worth hunting.',
        ],
        list: [
          'Fix leaks. They cost money also when the machine stands still.',
          'Use the lowest pressure that does the job.',
          'Shut off the air to machines that are not in use.',
          'Replace open blowing with a proper nozzle, and only while it is needed.',
        ],
      },
      {
        heading: 'The air service unit, part by part',
        table: {
          head: ['Part', 'Task', 'Care'],
          rows: [
            [
              'Shut-off valve',
              'Closes the supply and vents the machine',
              'Must be possible to lock during service',
            ],
            [
              'Filter',
              'Takes out particles and drops of water',
              'Drain the water, change the element',
            ],
            ['Regulator', 'Holds the pressure steady', 'Check the gauge and the setting'],
            ['Lubricator', 'Adds a mist of oil', 'Only if the equipment needs it'],
            [
              'Pressure switch',
              'Tells that there is pressure',
              'Test that the machine stops without it',
            ],
          ],
        },
        after: [
          'Modern cylinders and valves are usually greased for life. If oil is once added, it must go on being added, since it washes out the original grease.',
        ],
      },
      faults(
        [
          'The whole machine is slow',
          'Pressure drops when much air is used',
          'The gauge while the machine is running, not at rest',
        ],
        ['Water comes out of the exhausts', 'Dryer or drain not working', 'The filter bowl'],
        ['The pressure falls overnight', 'Leakage', 'Listen when it is quiet, or use soap water'],
      ),
      exercise(
        'See what a low supply pressure does.',
        [
          'Connect a source, a 5/2 push button valve and a double-acting cylinder with a load force of 200 N.',
          'Run Flow simulation, and look at the time for a stroke in Diagrams.',
          'Put a pressure reducing valve after the source and lower the pressure step by step.',
        ],
        'the cylinder gets slower long before it stops completely. It stops when pressure times area no longer exceeds the load and the friction.',
      ),
    ],
    questions: [
      [
        'Why should the pressure be read while the machine is running?',
        'At rest there is no flow and no pressure drop. The problem only shows when air is used.',
      ],
      [
        'What happens if you stop adding oil to equipment that has been lubricated?',
        'It runs dry, since the oil has washed out the original grease.',
      ],
    ],
  },
  cylinderdouble: {
    sections: [
      {
        heading: 'Moving a mass: force for acceleration',
        paragraphs: [
          'A load of 50 kg on a horizontal slide is to reach 0.5 m/s within the first 50 mm.',
        ],
        list: [
          'Acceleration: v² / (2 · s) = 0.25 / 0.1 = 2.5 m/s².',
          'Force to accelerate: 50 · 2.5 = 125 N.',
          'Friction in the slide, with a coefficient of 0.1: 50 · 9.81 · 0.1 = 49 N.',
          'Together 174 N.',
          'At most half the theoretical force: 348 N, which at 6 bar needs 580 mm², a bore of at least 27.2 mm.',
        ],
        after: [
          'The next standard size is **32 mm**. Without the acceleration a 16 mm cylinder would have looked large enough.',
        ],
      },
      {
        heading: 'Stopping it again: the energy at the end',
        paragraphs: [
          'The moving mass has the energy **E = m · v² / 2**, and something has to take it at the end position. For 50 kg at 0.5 m/s it is 6.25 J. Compare that with the permitted figure in the data sheet, which for a small cylinder can be a fraction of a joule.',
        ],
        list: [
          'Lower the speed. Half the speed gives a quarter of the energy.',
          'Use a cylinder with adjustable cushioning.',
          'Fit an external shock absorber that takes the load itself, not the piston rod.',
        ],
      },
      {
        heading: 'Buckling of the rod',
        paragraphs: [
          'A rod that pushes can bend sideways and fail even though the material is strong enough. The permitted force falls with the **square** of the free length: twice the length gives a quarter of the force. Data sheets have a diagram with force, stroke and rod diameter. A cylinder that pulls has no buckling problem, so turning the motion around can be the simplest solution.',
        ],
      },
      dataSheet(
        '**Bore, rod and stroke**: for example 32 / 12 / 100.',
        '**Pressure range**: often 1 to 10 bar. Below the lowest pressure friction takes over.',
        '**Permitted impact energy**, with and without cushioning.',
        '**Port size**: G1/8 is common at 32 mm.',
        '**Standard**: ISO 15552 for profile cylinders from 32 mm, ISO 6432 for small round ones. Cylinders to the same standard can be swapped between makes.',
        '**Magnet** in the piston, if sensors are to be fitted.',
      ),
      faults(
        ['No movement at all', 'No pressure, or both sides pressurized', 'Pressure at both ports'],
        [
          'Moves slowly in one direction',
          'That exhaust is throttled or blocked',
          'Throttle, silencer, bent tube',
        ],
        [
          'Jerky movement',
          'Meter-in, very low speed, or side load',
          'Which way the one-way flow control is turned',
        ],
        [
          'Creeps when it should stand still',
          'Leaking piston seal or valve',
          'Close off both ports and see if it still creeps',
        ],
        ['Bangs at the end', 'Too fast, or cushioning open', 'Speed and cushioning screw'],
      ),
      exercise(
        'Find the smallest bore that lifts 300 N at 6 bar with decent speed.',
        [
          'Calculate the theoretical bore: 300 / 0.6 = 500 mm², or 25.2 mm.',
          'Set the load force to 300 N and try 25, 32 and 40 mm in Flow simulation.',
          'Compare the time for a stroke in Diagrams, and the air used.',
        ],
        '25 mm gives 295 N and cannot lift it. 32 mm uses about 62 % of its force. 40 mm lifts with more to spare, but uses over half as much air again.',
      ),
    ],
    questions: [
      [
        'A mass of 10 kg moves at 1 m/s. What energy must be taken up at the end?',
        '10 · 1² / 2 = 5 J.',
      ],
      [
        'The rod is made twice as long. What happens to the permitted pushing force?',
        'It falls to a quarter, because of buckling.',
      ],
      [
        'Why is force for the load alone not enough when choosing the size?',
        'The mass must be accelerated and friction overcome, and there should be a margin.',
      ],
    ],
  },
  cylindersingle: {
    sections: [
      {
        heading: 'How much air is saved?',
        paragraphs: [
          'A 32 mm cylinder with 100 mm stroke holds 80 cm³ on the piston side. At 6 bar a single-acting one uses 0.080 · 7 = **0.56 litres** for out and back. A double-acting one with a 12 mm rod uses 0.080 + 0.069 = 0.149 litres at pressure, or 1.05 litres of free air. The single-acting one gets by on a little more than half.',
        ],
      },
      {
        heading: 'The spring decides the return',
        list: [
          'It is only made to bring back the piston and rod, not to do any work.',
          'Its force is lowest when it is most relaxed, at the end of the return. Friction is then most noticeable.',
          'It takes up room inside the cylinder, so single-acting cylinders are longer than double-acting ones for the same stroke.',
          'That is also why the strokes are short, usually below 100 mm.',
        ],
      },
      dataSheet(
        '**Spring force** at both ends of the stroke. Subtract the larger one from the theoretical force.',
        '**Lowest pressure**: higher than for a double-acting cylinder, as the spring must be overcome.',
        '**Largest stroke**: limited by the spring.',
        '**Type**: spring returns the rod (push) or spring sends it out (pull).',
      ),
      faults(
        [
          'Does not return fully',
          'Weak or broken spring, side load, blocked exhaust',
          'Push the rod in by hand without pressure',
        ],
        [
          'Returns slowly',
          'The exhaust air has to pass a narrow valve or silencer',
          'Take off the silencer and compare',
        ],
        [
          'Goes only part of the way out',
          'Pressure too low for spring and load',
          'Pressure at the port',
        ],
        ['Air hisses from the vent hole', 'Worn piston seal', 'The hole on the spring side'],
      ),
      exercise(
        'Compare the return with and without a quick-exhaust valve.',
        [
          'Connect a source, a normally closed 3/2 push button and a single-acting push cylinder.',
          'Run Flow simulation and look at the time for the return in Diagrams.',
          'Put a quick-exhaust valve right at the cylinder port and run again.',
        ],
        'the return gets faster, as the air no longer has to go back through the 3/2 valve. The way out is hardly affected.',
      ),
    ],
    questions: [
      [
        'Why are single-acting cylinders rarely longer than 100 mm in stroke?',
        'The spring would take up too much room and lose force.',
      ],
      ['How much free air does 80 cm³ at 6 bar correspond to?', '0.080 · 7 = 0.56 litres.'],
    ],
  },

  // ------------------------------------------------------------------ 3/2 valves
  valve32button: {
    sections: [
      {
        heading: 'Two hands to start',
        paragraphs: [
          'Two push button valves in AND are sometimes used so that both hands are busy when a press starts. Plain AND is **not enough** as protection: one button can be tied down. A real two-hand control also requires that both are pressed within 0.5 seconds of each other, and that both are let go before the next start (ISO 13851). It is a safety component of its own.',
        ],
      },
      {
        heading: 'Choosing a manual valve',
        table: {
          head: ['Head', 'Used for'],
          rows: [
            ['Push button', 'Start, short signals'],
            ['Mushroom button', 'Stop, easy to hit'],
            ['Lever or knob that stays', 'Choices: manual or automatic'],
            ['Pedal', 'When both hands are needed for the work'],
            ['Key', 'Functions only some people may use'],
          ],
        },
      },
      dataSheet(
        '**Ports**: M5 or G1/8 for signals, larger for driving a cylinder directly.',
        '**Actuating force**: how hard you have to push, usually 10 to 40 N.',
        '**Flow**: small button valves have a low figure. They are made for signals.',
        '**Can port 1 and 3 be swapped?** On some poppet valves they cannot.',
      ),
      faults(
        ['No air on 2 when pressed', 'No supply on 1, or 1 and 3 swapped', 'Pressure on port 1'],
        [
          'Air leaks from 3 at rest',
          '1 and 3 swapped, or a worn seal',
          'The port numbers on the body',
        ],
        [
          'The signal does not go away',
          'The exhaust on 3 is blocked',
          'Silencer or plug in port 3',
        ],
      ),
      exercise(
        'A cylinder is to go out when button S1 is pressed and return when S2 is pressed.',
        [
          'Place two normally closed 3/2 push buttons, a 5/2 valve with air pilots at both ends and a double-acting cylinder.',
          'Connect S1 to 14 and S2 to 12.',
          'Press S1 for a moment, then S2.',
          'Now hold S1 and press S2. With one mouse: Ctrl+click keeps a button in for as long as Ctrl is down.',
        ],
        'short presses are enough, since the 5/2 valve remembers. With S1 held, S2 does nothing: signal overlap, caused by your own finger.',
      ),
    ],
    questions: [
      [
        'Why are two buttons in AND no real two-hand protection?',
        'One can be tied down. The time between the presses must be checked too.',
      ],
      [
        'Why should a small button valve not drive a large cylinder?',
        'It lets through too little air. Let it control a larger valve.',
      ],
    ],
  },
  valve32limit: {
    sections: [
      {
        heading: 'How long does the signal last?',
        paragraphs: [
          'A one-way roller gives a signal only while the cam passes. If the cam presses the roller over 10 mm and the rod moves at 0.5 m/s, the pulse lasts 10 / 500 = **0.02 seconds**. That must be enough to fill the signal line and switch the next valve. With long lines or high speed it may not be.',
        ],
        list: [
          'Lower the speed where the cam passes, or use a longer cam.',
          'Keep the signal line short and thin: a small volume fills quickly.',
          'Use an ordinary roller and solve the overlap with a cascade instead.',
        ],
      },
      {
        heading: 'Which positions are worth checking?',
        paragraphs: [
          'A sensor should prove that the step is **done**. For a clamp, the outer end position may be the wrong choice: with a workpiece in place the cylinder never gets there. Then the pressure (a pressure sequence valve) or a position range is a better proof.',
        ],
      },
      dataSheet(
        '**Actuating force** at a given pressure. A small cylinder must be able to press it.',
        '**Travel**: how far the roller moves before the valve switches, and how far it may go in all.',
        '**Permitted speed and angle** of the cam, often at most 30°.',
        '**Direction**: which way a one-way roller folds.',
      ),
      faults(
        [
          'The next step does not start',
          'The roller is not pressed far enough',
          'Position of the cam in the end position',
        ],
        [
          'The signal comes too early',
          'The valve is mounted too far in',
          'Move it, or change the range of the sensor',
        ],
        [
          'The signal never disappears',
          'The cam stays on the roller',
          'Signal overlap: one-way roller or cascade',
        ],
        [
          'The roller breaks',
          'It is used as a mechanical stop',
          'The cylinder must stop by itself or against a fixed stop',
        ],
      ),
      exercise(
        'Let a cylinder go back and forth by itself.',
        [
          'Place a double-acting cylinder with the sensors A0 and A1, and a 5/2 valve with air pilots at both ends.',
          'Place two 3/2 limit valves, with the sensor keys A0 and A1.',
          'Connect the A0 valve to 14 and the A1 valve to 12.',
          'Add a 3/2 push button in series with the A0 valve.',
        ],
        'the cylinder makes one double stroke for each press, and goes on as long as the button is held. The button and a0 in series are an AND.',
      ),
    ],
    questions: [
      [
        'The cam presses the roller for 20 mm at 1 m/s. How long is the pulse?',
        '20 / 1000 = 0.02 seconds.',
      ],
      [
        'Why should a limit valve not be used as a mechanical stop?',
        'It is made to sense, not to take up force. It breaks.',
      ],
    ],
  },
  valve32air: {
    sections: [
      {
        heading: 'How far can a signal travel?',
        paragraphs: [
          'A pilot line has to be filled before the valve switches. Ten metres of tube with 2.5 mm inside diameter hold about 49 cm³, and all of it must pass through the small valve that sends the signal. The delay grows quickly with the length, since a longer tube both holds more and resists more.',
        ],
        list: [
          'Place the main valve near the cylinder and let only the thin signal line be long.',
          'Use an electric signal when the distance is large. It is there at once.',
          'Remember that the line must also be **emptied** before the valve goes back.',
        ],
      },
      {
        heading: 'Two 3/2 valves instead of one 5/2',
        paragraphs: [
          'With one 3/2 valve for each cylinder port, the two sides can be controlled separately. Both off: the cylinder is vented and free. Both on: it has pressure on both sides. One on: it moves. That gives the same possibilities as a 5/3 valve and more, and is common in valve terminals.',
        ],
      },
      dataSheet(
        '**Pilot pressure**: lowest value, sometimes as a curve against the pressure on port 1.',
        '**Switching time** on and off, often 10 to 50 milliseconds.',
        '**Flow** as C and b, or Qn.',
        '**Can it be used for vacuum**, or with the flow reversed?',
      ),
      faults(
        ['Does not switch', 'Pilot pressure too low', 'Pressure at 12 or 10, near the valve'],
        ['Switches late', 'Long pilot line', 'Length and diameter of the line'],
        ['Does not go back', 'The pilot is not vented', 'The exhaust of the signal valve'],
        [
          'Works the wrong way round',
          'Normally open instead of closed',
          'The type, and the number of the pilot port',
        ],
      ),
      exercise(
        'Build a self-holding circuit with air.',
        [
          'Place a normally closed 3/2 push button (start), an OR valve, a normally closed 3/2 air-piloted valve and a normally open 3/2 push button (stop).',
          'Start goes to one input of the OR valve, and its output to pilot 12.',
          'From port 2 of the air-piloted valve, one line goes to a single-acting cylinder and one through the stop valve (1 → 2) to the other input of the OR valve.',
          'Press start briefly, then stop.',
        ],
        'the cylinder stays out after start and returns at stop. It is the pneumatic twin of a relay that holds itself.',
      ),
    ],
    questions: [
      [
        'Why is the main valve placed near the cylinder and not near the button?',
        'The thin signal line can be long, but the large air flow should have a short way.',
      ],
      ['Which pilot port has a normally open 3/2 valve?', '10: the signal closes the supply.'],
    ],
  },

  // ------------------------------------------------------------------ 5/2, 5/3, solenoid
  valve52: {
    sections: [
      {
        heading: 'What happens during the switching',
        paragraphs: [
          'The spool needs some milliseconds to move over. What the ports do meanwhile depends on how the spool is made. If all ports are closed for a moment, no air is lost. If they are open to each other, a little air slips from 1 straight to the exhaust. If a spool stops half way, because of low pilot pressure or dirt, that little puff becomes a steady leak through 3 or 5.',
        ],
      },
      {
        heading: 'Choosing the size with C',
        list: [
          'Work out the flow. Example from "The valve size": about 100 l/min of free air for a 32 mm cylinder at 0.3 m/s.',
          'Convert: 100 / 60 = 1.7 dm³/s.',
          'If the flow through the valve were choked at 7 bar absolute, C = 1.7 / 7 = 0.24 would do.',
          'But then most of the pressure would be lost in the valve. Take two to three times as much, so that the pressure drop is small: C of about 0.5 to 0.7.',
        ],
        after: [
          'The valve, the tubing, the fittings and the silencer all share the pressure drop. The narrowest one decides.',
        ],
      },
      {
        heading: 'Four typical circuits',
        table: {
          head: ['Circuit', 'Left end', 'Right end'],
          rows: [
            ['Out while a button is held', 'Air pilot from the button', 'Spring'],
            ['Out and in with two buttons', 'Air pilot from S1', 'Air pilot from S2'],
            ['One stroke per press', 'Air pilot from S1', 'Air pilot from the limit valve a1'],
            ['Goes back and forth', 'Air pilot from a0', 'Air pilot from a1'],
          ],
        },
        after: [
          'Set each of them up in the box at the top of the page and read what happens at a fault.',
        ],
      },
      dataSheet(
        '**Function**: 5/2 monostable or bistable, and the kind of return: mechanical spring or air spring.',
        '**Flow**: C and b according to ISO 6358, or Qn.',
        '**Pressure range**: a pilot-operated valve has a lowest pressure, often 1.5 to 3 bar.',
        '**Switching times** on and off. They are often different.',
        '**Port size and mounting**: threaded, on a base plate (ISO 5599 or ISO 15407) or in a valve terminal.',
      ),
      faults(
        ['Nothing happens', 'No signal, or no pilot air', 'Pressure on 14, and on 1 or X'],
        [
          'Steady leak from 3 or 5',
          'Spool stuck half way, or leaking piston seal in the cylinder',
          'Take off the lines on 2 and 4: does it still leak?',
        ],
        [
          'Stays after the signal has gone',
          'It is bistable, or the pilot is not vented',
          'The type of valve, and the line to 14',
        ],
        ['Cylinder goes the wrong way', 'Lines on 2 and 4 swapped', 'Follow 4 to the cap end'],
        [
          'Switches back by itself',
          'Vibration, or a spring where you expected a memory',
          'Mounting: the spool should lie level',
        ],
      ),
      exercise(
        'One press on start is to give exactly one double stroke, also if the button is held.',
        [
          'Build: button to 14, limit valve a1 to 12, cylinder on 4 and 2.',
          'Hold the button. The cylinder stops in its outer position: signal overlap.',
          'Put a time delay valve (on-delay, normally open, 0.5 s) between the button and 14, with the button connected to both 1 and 10.',
          'Hold the button again.',
        ],
        'the long signal becomes a short pulse, 14 is vented before a1 comes, and the cylinder returns although the button is still held.',
      ),
    ],
    questions: [
      [
        'Air leaks steadily from port 5. Name two possible causes.',
        'A spool that has stopped half way, or a leaking piston seal in the cylinder.',
      ],
      [
        'Why choose a larger C than the choked flow requires?',
        'So that the pressure is available in the cylinder instead of being lost in the valve.',
      ],
    ],
  },
  valve53: {
    sections: [
      {
        heading: 'How far does the cylinder glide?',
        paragraphs: [
          'With a closed centre the air is shut in, but the load is still moving. It compresses the air in front of it until the energy is used up. More mass, higher speed and a longer tube give a longer glide. Afterwards the piston can spring back a little.',
          'Repeatability is thus some millimetres at best, and varies with load and speed. When a fixed position is needed: use a mechanical stop, a cylinder with a rod lock, or an electric axis.',
        ],
      },
      {
        heading: 'Holding a load safely',
        table: {
          head: ['Solution', 'If a tube breaks', 'After an hour'],
          rows: [
            ['5/3 closed centre', 'The load falls', 'It has crept down'],
            [
              'Pilot-operated check valves at the cylinder',
              'The load stays',
              'It may have crept a little',
            ],
            ['Rod lock (clamps the rod)', 'The load stays', 'It stays'],
            ['Mechanical support', 'The load stays', 'It stays'],
          ],
        },
        after: ['Nobody may work under a load that is held by air alone.'],
      },
      {
        heading: 'Two signals and three positions',
        table: {
          head: ['14', '12', 'Position', 'With closed centre'],
          rows: [
            ['0', '0', 'Middle', 'Stops'],
            ['1', '0', 'Left', 'Goes out'],
            ['0', '1', 'Right', 'Goes in'],
            ['1', '1', 'Middle', 'Stops'],
          ],
        },
        after: [
          'The valve has no memory at all. That makes it easy to understand: the signals right now tell the whole truth about where it stands.',
        ],
      },
      dataSheet(
        '**Centre position**: closed, exhausted or pressurized. It cannot be changed afterwards, so order the right one.',
        '**Leakage**: decides how long a closed centre holds.',
        '**Flow in the middle position**, for exhausted and pressurized centres. It can be lower than in the end positions.',
        '**Lowest pilot pressure**: higher than for a 5/2 valve, as there are springs to overcome.',
      ),
      faults(
        [
          'The cylinder creeps when stopped',
          'Leakage in valve, fittings or piston seal',
          'Close off the cylinder ports one at a time',
        ],
        [
          'Jerks violently after a stop',
          'Exhausted centre: both sides are empty',
          'Use a soft start, or another centre',
        ],
        [
          'Does not reach the end',
          'The signal ends too early',
          'Self-holding until the end position is reached',
        ],
        ['Does not stop in the middle', 'One signal remains', 'Both pilots or coils'],
      ),
      exercise(
        'Compare the three centres.',
        [
          'Set up a 5/3 valve with push buttons at both ends and a double-acting cylinder with 200 mm stroke.',
          'Run Flow simulation, hold the left button and let go when the rod is half way.',
          'Do the same with exhausted and pressurized centre.',
          'Repeat with a load force of 100 N against the movement.',
        ],
        'closed: stops with a short glide. Exhausted: loses its force, and the load can push it back. Pressurized: creeps outwards if the load is smaller than the force on the rod area, about 68 N for a 12 mm rod, and otherwise not.',
      ),
    ],
    questions: [
      [
        'Which position does a 5/3 valve take if both signals are on?',
        'The middle one, as with no signals.',
      ],
      [
        'Why is a 5/3 valve with closed centre no safe way to hold a load?',
        'It leaks a little, and if a tube breaks the load falls.',
      ],
      [
        'A stopped cylinder jumps at the restart. Which centre does the valve probably have?',
        'Exhausted: there is no air on the exhaust side to brake with.',
      ],
    ],
  },
  solenoidvalves: {
    sections: [
      {
        heading: 'How fast does it switch?',
        paragraphs: [
          'From the moment the contact closes until the cylinder moves, several things happen in turn: the current builds up in the coil, the core moves, the pilot chamber fills, the spool moves, and the tube to the cylinder fills. The valve itself often takes 10 to 40 milliseconds. The tube can take longer than all the rest.',
        ],
      },
      {
        heading: 'The coil hits back when it is switched off',
        paragraphs: [
          'A coil stores energy in its magnetic field. When the current is broken, the coil tries to keep it going and produces a voltage peak of several hundred volts. That wears out contacts and can destroy a transistor output.',
          'A **diode** in parallel with the coil, blocking in normal operation, lets the current die out in a loop of its own. It is often built into the connector, together with the lamp. The drawback is that the valve switches off a little later. The polarity then matters: turned the wrong way, the diode is a short circuit.',
        ],
      },
      {
        heading: 'Heat in the coil',
        paragraphs: [
          'A coil that is on gets warm: 60 to 80 °C on the surface is not unusual, and is no fault. Look for the **duty cycle** in the data sheet: 100 % ED means it can stay on all the time. Many valves lower the current after the start, since holding the core takes less than pulling it in.',
        ],
      },
      dataSheet(
        '**Voltage and power**: 24 V DC, 1 to 5 W is usual.',
        '**Tolerance**: often ±10 %. At 21 V the coil may no longer pull.',
        '**Duty cycle**: 100 % ED for continuous operation.',
        '**Pilot pressure range**, and whether the pilot is internal or external.',
        '**Protection class**: IP65 stands dust and water jets, with the connector fitted.',
        '**Manual override**: spring return or with detent.',
      ),
      faults(
        ['Lamp dark, no click', 'No voltage', 'Fuse, contacts, cable, 0 V'],
        ['Lamp lit, no click', 'Broken coil or stuck core', 'Resistance of the coil: U² / P'],
        ['Click, valve does not switch', 'No pilot air', 'Pressure, internal or external pilot'],
        ['Manual override works, coil does not', 'Electric fault', 'Voltage at the connector'],
        [
          'Stays on after the current has gone',
          'Core stuck, or leakage current through an electronic output',
          'Pull out the connector',
        ],
      ),
      exercise(
        'Control a cylinder with one coil and self-holding.',
        [
          'Place a 5/2 solenoid valve with spring return and coil Y1, and a double-acting cylinder with the sensor A1.',
          'Electric diagram, branch 1: +24 V, NC push button (stop), NO push button (start), coil K1, 0 V.',
          'Put an NO contact K1 beside the start button, and branch 2: contact K1 and solenoid Y1.',
          'Add an NC contact A1 in branch 1, before the coil.',
        ],
        'one press sends the rod out. At a1 the contact opens, K1 lets go, and the spring brings the rod back. The stop button does the same at any time.',
      ),
    ],
    questions: [
      ['What is the resistance of a 24 V coil of 3 W?', '24² / 3 = 192 Ω.'],
      [
        'What does the diode beside a coil do?',
        'It takes care of the voltage peak when the current is switched off.',
      ],
      [
        'The coil is 70 °C warm. Is it broken?',
        'Not necessarily. Coils get that warm when they are on for a long time.',
      ],
    ],
  },

  // ------------------------------------------------------------------ logic
  and: {
    sections: [
      {
        heading: 'What it does not check',
        paragraphs: [
          'An AND valve asks whether both signals are there **now**, not in which order they came or for how long. If one signal is stuck on, the function has silently become a plain connection for the other one. That is worth remembering when a condition is there for protection.',
        ],
      },
      {
        heading: 'AND in four languages',
        table: {
          head: ['Technique', 'How AND is made'],
          rows: [
            ['Pneumatics', 'AND valve, or two valves in series'],
            ['Relays', 'Two NO contacts in series'],
            ['PLC', 'The AND block, or & in text'],
            ['Mathematics', 'S = A · B'],
          ],
        },
        after: [
          'The truth table is the same in all four. Learn it once, and you can move between them.',
        ],
      },
      faults(
        [
          'No output though both signals are on',
          'One of them has too low pressure',
          'Pressure at both inputs',
        ],
        [
          'Output with only one signal',
          'The other input has forgotten pressure',
          'Is the other line vented at rest?',
        ],
        [
          'The output is weak',
          'The lower of the two pressures passes',
          'Feed both from the same supply',
        ],
        [
          'The signal goes away slowly',
          'It is vented through the valve that sent it',
          'The exhausts of both signal valves',
        ],
      ),
      exercise(
        'A press may start only if the cylinder is in and a guard is closed.',
        [
          'Place three 3/2 valves: a start button, a limit valve on A0 and a push button that stands for the guard.',
          'Connect the start button and the A0 valve to a first AND valve.',
          'Connect its output and the guard to a second AND valve, and that output to port 14 of a 5/2 valve with spring return.',
          'Try all combinations and write the truth table. There are eight. Ctrl+click keeps several buttons in while Ctrl is down.',
        ],
        'only one of the eight rows gives a signal. When the rod leaves a0 the condition is broken, and the cylinder turns back: a memory is needed if the stroke is to be completed.',
      ),
    ],
    questions: [
      ['How many rows does the truth table for three conditions have?', 'Eight: 2 · 2 · 2.'],
      [
        'One of the signals is stuck on. What has the AND valve become?',
        'A plain connection for the other signal. The condition no longer protects.',
      ],
    ],
  },
  or: {
    sections: [
      {
        heading: 'More than two signals',
        paragraphs: [
          'Connect OR valves in a chain or as a tree. Four signals need three valves. In a tree each signal passes two valves, in a chain the first passes three. The tree is a little faster and more even.',
        ],
      },
      {
        heading: 'AND and OR together',
        paragraphs: [
          'Example: start from place 1 **or** place 2, **and** only if the cylinder is in. Written S = (S1 + S2) · a0. The brackets matter: do the OR first. If the order is swapped, S1 + (S2 · a0), place 1 would start the machine also when the cylinder is out.',
        ],
      },
      faults(
        [
          'No output from one of the inputs',
          'The ball is stuck, or that line is blocked',
          'Pressure at that input',
        ],
        [
          'Air escapes from the exhaust of the other signal valve',
          'The ball does not seal, or a T-joint is used instead',
          'Dirt in the seat, and the circuit',
        ],
        ['The output does not go away', 'The other signal is still on', 'Both inputs'],
        [
          'Unsteady signal',
          'Both inputs have nearly the same low pressure, and the ball wanders',
          'Pressure of the signals',
        ],
      ),
      exercise(
        'A cylinder is to be started from two places, but only when it is in.',
        [
          'Place two 3/2 push buttons and an OR valve.',
          'Connect its output to an AND valve, with a limit valve on A0 to the other input.',
          'The output of the AND valve goes to 14 on a bistable 5/2 valve. A limit valve on A1 goes to 12.',
          'Then replace the OR valve with a plain junction, and look at the pressure of the signal in Flow simulation.',
        ],
        'with the OR valve either button gives a full signal of 6 bar. With the junction, air escapes through the exhaust of the other button for as long as you press, and only about 4.5 bar is left. The valve may still switch here, but with long lines or a lower supply it will not.',
      ),
    ],
    questions: [
      ['How do you write "S1 or S2, and a0"?', 'S = (S1 + S2) · a0. The brackets are needed.'],
      ['How many OR valves do five signals need?', 'Four.'],
    ],
  },
  timedelay: {
    sections: [
      {
        heading: 'Why the pressure curve bends',
        paragraphs: [
          'The reservoir fills quickly at first and then more and more slowly, because the pressure difference that drives the air gets smaller. Near the supply pressure the curve is almost flat. If the valve switched at 5.5 bar, a tiny change in supply would shift the time a lot. At 3 bar the curve is still steep, and the time is more dependable.',
        ],
      },
      {
        heading: 'Time or position: which should control the next step?',
        paragraphs: [
          'Time says that something **should** be done, a sensor that it **is** done. If a cylinder sticks, a circuit controlled by time goes on regardless. Use a sensor wherever you can, and time only for what cannot be sensed: glue that has to set, pressure that has to act, a part that has to cool.',
        ],
      },
      faults(
        [
          'The time varies',
          'Supply pressure varies, or the reservoir is not emptied between cycles',
          'Pressure, and the pause between signals',
        ],
        [
          'Never switches',
          'The signal is shorter than the time, or its pressure is below the switching pressure',
          'Length and pressure of the signal',
        ],
        [
          'Switches at once',
          'Off-delay chosen instead of on-delay, or the throttle fully open',
          'The type, and the direction of the check valve',
        ],
        [
          'The time gets longer over the months',
          'Dirt in the throttle',
          'Filter, and the throttle screw',
        ],
      ),
      exercise(
        'A cylinder presses a label for 2 seconds and then returns.',
        [
          'Button to 14 on a bistable 5/2 valve, cylinder on 4 and 2.',
          'A limit valve on A1 gives the signal to port 12 of a time delay valve: on-delay, normally closed, 2 s.',
          'Its output goes to 12 on the 5/2 valve.',
          'Check the time in Diagrams.',
        ],
        'the time starts when the rod reaches a1, not when the button is pressed, so the pressing time is the same whatever the speed of the cylinder.',
      ),
    ],
    questions: [
      [
        'Why does the valve switch at 3 bar and not close to 6?',
        'The pressure curve is steeper there, so the time is less sensitive to changes.',
      ],
      [
        'What is the risk of letting time start the next step?',
        'The step starts even if the previous movement never finished.',
      ],
    ],
  },
  counter: {
    sections: [
      {
        heading: 'Counting up or down',
        paragraphs: [
          'A counter that counts **down** starts at the preset and gives its signal at zero, so it shows how many are left. One that counts **up** shows how many are done. The function is the same; only the display differs. A PLC has both, CTU and CTD.',
        ],
      },
      {
        heading: 'Pulses that are too fast or too many',
        list: [
          'A pneumatic counter needs time for each pulse, and just as much for the pause between them. Both have to be long enough for the pressure to rise and fall.',
          'A roller that vibrates at the edge of a cam can give several pulses for one stroke.',
          'An electric contact bounces for some milliseconds. A PLC therefore filters its inputs.',
        ],
      },
      faults(
        [
          'Counts too few',
          'The pulse is too short, or the pressure does not go away in between',
          'Speed past the limit valve, length of the line',
        ],
        ['Counts too many', 'The signal flutters', 'Position of the cam against the roller'],
        ['Does not count at all', 'Reset is on all the time', 'Pressure on 10'],
        ['No output though the number is reached', 'No supply on port 1', 'Pressure on 1'],
      ),
      exercise(
        'A cylinder is to make three double strokes for each press on start.',
        [
          'Build the back and forth circuit: limit valve A0 to 14 and A1 to 12 on a bistable 5/2 valve.',
          'Put a normally closed air-piloted 3/2 valve in the line from the A0 valve to 14. It decides whether new strokes may start.',
          'A second bistable 5/2 valve holds it open. The start button sets that valve, and the output of the counter (preset 3) resets it.',
          'A1 gives pulses to 12 on the counter, and the start button resets it through 10.',
        ],
        'the third pulse from a1 closes the way for a new start. The cylinder returns and stops at a0. The next press resets the counter and opens again.',
      ),
    ],
    questions: [
      [
        'What is the difference between counting up and down?',
        'Up shows how many are done, down how many are left. The signal comes at the same moment.',
      ],
      [
        'Why can the count be too high?',
        'A signal that flutters at the edge gives several pulses.',
      ],
    ],
  },
  pressuresequence: {
    sections: [
      {
        heading: 'Finding the setting by measuring',
        list: [
          'Run the cylinder without a workpiece and note the highest pressure during the movement.',
          'Let it clamp, and note the pressure it ends up at.',
          'Set the valve in between, nearer the upper figure, but at least 0.5 bar below the lowest supply pressure you expect.',
        ],
        after: [
          'Note that the highest pressure often comes right at the **start**, when the other side of the piston is still full. If the two figures lie close to each other there is no safe setting. Throttle the supply (meter-in), so that the other side has time to empty.',
        ],
      },
      {
        heading: 'Pressure and position together',
        paragraphs: [
          'If the workpiece is missing, the cylinder goes to its end position and the pressure rises there too: the valve switches, and the drill starts in empty air. Combine the signal with a limit valve in an AND: pressure reached **and** the rod at the place where the workpiece should be.',
        ],
      },
      faults(
        [
          'Switches during the movement',
          'Set too low, or the supply is not throttled',
          'Pressure in the line during the stroke',
        ],
        ['Never switches', 'Set above the supply pressure', 'Setting and supply'],
        [
          'Switches without a workpiece',
          'The pressure rises at the end position too',
          'Add a position signal',
        ],
        [
          'No output though the pressure is reached',
          'No supply on 1',
          'Pressure on 1: the pilot needs it too',
        ],
      ),
      exercise(
        'Clamp with at least 300 N before a second cylinder starts.',
        [
          'Cylinder A has 32 mm bore: 300 / 804 = 0.37 N/mm², so the setting is 3.7 bar.',
          'Put a one-way flow control valve at the cap end of A, turned for meter-in and set to 10 %.',
          'Connect the line between it and the cylinder to port 12 of the pressure sequence valve as well.',
          'Its output goes to 14 on the valve of cylinder B.',
          'Run Flow simulation and compare the pressure of A with the start of B in Diagrams.',
        ],
        'B starts when A has stopped and its pressure passes 3.7 bar. Take away the flow control valve, and B starts when A has hardly moved: the rod side is still full of air at the start, so the pressure behind the piston has to be high to get it going at all.',
      ),
    ],
    questions: [
      [
        'Why should the pressure be combined with a position?',
        'The pressure also rises when the cylinder reaches its end without a workpiece.',
      ],
      [
        'How far below the supply pressure should the setting be?',
        'Clearly below, for example 0.5 bar, so that small variations do not stop the machine.',
      ],
    ],
  },

  // ------------------------------------------------------------------ flow control
  check: {
    sections: [
      {
        heading: 'A tank as a reserve',
        paragraphs: [
          'A tank of 2 litres behind a check valve is at 6 bar when the network fails. How much is left after one return stroke of a 32/12 cylinder with 100 mm stroke, which takes 0.069 litres?',
        ],
        list: [
          'Absolute pressure before: 7 bar. Volume before: 2 litres.',
          'Volume after: 2 + 0.069 = 2.069 litres.',
          'Boyle’s law: 7 · 2 / 2.069 = 6.77 bar absolute, or about **5.8 bar**.',
        ],
        after: [
          'The tank is enough for many strokes. Without the check valve, the air would have run back into the empty network at once.',
        ],
      },
      dataSheet(
        '**Opening pressure**: how much is needed for it to open, for example 0.1 bar.',
        '**Flow** in the free direction, C or Qn.',
        '**Leakage** in the closed direction. Soft seals are tighter than metal.',
        '**Direction**: marked with an arrow on the body.',
      ),
      faults(
        ['No flow at all', 'Turned the wrong way', 'The arrow on the body'],
        [
          'Leaks backwards',
          'Dirt on the seat, or a worn seal',
          'Close the supply and watch the pressure after the valve',
        ],
        ['Rattles', 'The flow is too small to hold it open', 'Smaller valve, or a weaker spring'],
      ),
      exercise(
        'Let a cylinder keep its pressure when the supply is lost.',
        [
          'Connect a source, a normally closed 3/2 push button, a check valve and port 1 of a 5/2 push button valve with a double-acting cylinder.',
          'Hold the 3/2 valve, which stands for the network, and run the cylinder out. Ctrl+click keeps several buttons in while Ctrl is down.',
          'Let go of it, so that the line before the check valve is vented.',
          'Take away the check valve and do the same.',
        ],
        'with the check valve the air stays in the circuit, and the cylinder keeps its force. Without it, the air leaves through the exhaust of the 3/2 valve.',
      ),
    ],
    questions: [
      [
        'What must be read on the body before the valve is fitted?',
        'The arrow for the flow direction.',
      ],
      [
        'Why is there a check valve before a reserve tank?',
        'So that the air does not run back when the network pressure falls.',
      ],
    ],
  },
  throttle: {
    sections: [
      {
        heading: 'Setting a wanted speed',
        paragraphs: [
          'A cylinder is to take 0.4 seconds for 100 mm. The average speed is 100 / 0.4 = 250 mm/s. The piston of a 32 mm cylinder then sweeps 804 mm² · 250 mm/s = 201 cm³/s.',
          'If the exhaust chamber (691 mm², thus 173 cm³/s) holds 5 bar during the movement, that is 6 bar absolute, and the throttle must let through 0.173 · 6 = 1.04 dm³/s of free air. With choked flow, C = 1.04 / 6 = **0.17**. The pressure cancels out: the speed depends only on C and the area. That is why meter-out is so steady.',
        ],
      },
      {
        heading: 'Limits to how slow it can go',
        paragraphs: [
          'Below about 50 mm/s ordinary cylinders start to move in jerks, as the friction at rest is higher than the friction in motion. Special low-speed cylinders manage 5 to 10 mm/s. If the movement has to be slow **and** even, a hydraulic brake cylinder beside the pneumatic one is a classic solution, since oil cannot be compressed.',
        ],
      },
      dataSheet(
        '**Flow fully open**, C or Qn. It must be larger than what the cylinder needs.',
        '**Number of turns** of the screw: many turns make fine adjustment easier.',
        '**Characteristic**: how the flow follows the turns. Often little happens in the first ones.',
        '**Locking**: nut or snap, so that the setting stays.',
      ),
      faults(
        [
          'The setting has no effect',
          'Something else is narrower, or the throttle sits in a line with no flow',
          'Where the exhaust air goes',
        ],
        [
          'Both directions change',
          'A plain throttle in a working line',
          'Use a one-way flow control valve',
        ],
        [
          'The speed changes from day to day',
          'Dirt, or the screw is not locked',
          'Lock nut and filter',
        ],
        [
          'The valve switches badly after throttling',
          'The throttle sits before port 1 of a valve with internal pilot',
          'Move the throttle to the exhaust',
        ],
      ),
      exercise(
        'Set different speeds out and in with two plain throttles.',
        [
          'Place a 5/2 valve with the ends of ports 3 and 5 set to "Port".',
          'Connect a throttle valve to each, with its other end open to the air.',
          'Set the one on 3 to 20 % and the one on 5 to 50 %.',
          'Read the times in Diagrams, in Flow simulation.',
        ],
        'the rod goes out slowly and in faster. Swap the figures, and it is the other way round.',
      ),
    ],
    questions: [
      ['150 mm in 0.5 seconds: what is the average speed?', '300 mm/s, or 0.3 m/s.'],
      [
        'Why does a cylinder jerk at very low speed?',
        'The friction at rest is higher than in motion.',
      ],
    ],
  },
  oneway: {
    sections: [
      {
        heading: 'Four ways to turn two valves',
        table: {
          head: ['At A (cap end)', 'At B (rod end)', 'Result'],
          rows: [
            ['Meter-out', 'Meter-out', 'Even in both directions. The normal choice'],
            ['Meter-in', 'Meter-in', 'Often jerky. A pulling load runs away'],
            ['Meter-in', 'Meter-out', 'Out is throttled twice, in is free'],
            ['Meter-out', 'Meter-in', 'In is throttled twice, out is free'],
          ],
        },
        after: [
          'The last two are what you get when one of the valves has been turned the wrong way. One direction does not react to its screw at all.',
        ],
      },
      {
        heading: 'Why the start can be a jump',
        paragraphs: [
          'Meter-out needs air in the chamber it is to brake. After a long stop, or the first time the pressure comes on, that chamber is empty, and the first stroke is fast and uncontrolled. A soft-start valve, which lets the pressure rise slowly at the start, removes the problem.',
        ],
      },
      dataSheet(
        '**Flow both ways**: throttled (adjustable) and free. They are given separately.',
        '**Meter-out or meter-in version**: screw-in valves are made for one of them, and look the same from the outside. See the symbol on the body.',
        '**Thread and tube**: for example G1/8 and 6 mm.',
      ),
      faults(
        [
          'The wrong direction changes',
          'The valve is turned the wrong way, or sits at the other end',
          'The symbol on the body',
        ],
        ['Jerky', 'Meter-in', 'Turn it around'],
        ['First stroke much too fast', 'Empty exhaust chamber', 'Soft start'],
        [
          'No difference between the screws',
          'The narrowest place is elsewhere',
          'Valve, tube and silencer',
        ],
      ),
      exercise(
        'Make a cylinder with a pulling load go out at an even speed.',
        [
          'Double-acting cylinder, 200 mm stroke, and a load force of −150 N: with a minus sign the load pulls the rod out.',
          'Put a one-way flow control valve at the rod end, turned for meter-out and set to 15 %.',
          'Move the same setting to the cap end as meter-in, and compare the speed curves in Diagrams.',
        ],
        'with meter-out there is a small jump until the air on the rod side has been compressed, and then the speed is even. With meter-in the rod goes faster and faster all the way, whatever the setting. The pressure on the rod side shows why: with meter-in there is nothing there that holds.',
      ),
    ],
    questions: [
      [
        'The screw at one end does not affect either direction as expected. What do you suspect?',
        'That the valve is turned the wrong way.',
      ],
      [
        'Why is the first stroke after a long stop often too fast?',
        'The exhaust chamber is empty, so there is no air to throttle.',
      ],
    ],
  },
  reducer: {
    sections: [
      {
        heading: 'How much can be saved?',
        paragraphs: [
          'The return stroke often moves nothing but the rod. Lowering its pressure from 6 to 3 bar saves (7 − 4) / 7 = 43 % of the air on that side. For a 63/20 cylinder with 300 mm stroke the rod side holds 0.84 litres: at 6 bar it takes 5.9 litres of free air, at 3 bar 3.4. At 10 strokes a minute the saving is 25 litres a minute, for one valve.',
        ],
      },
      {
        heading: 'Setting it on a real machine',
        list: [
          'Back the knob off until the pressure is clearly below the wanted value.',
          'Turn it up **towards** the wanted value. Coming from below, friction in the valve does not fool you.',
          'Check while air is flowing, not only at rest.',
          'Lock the knob, and mark the right value on the gauge.',
        ],
      },
      dataSheet(
        '**Pressure ranges**: inlet for example up to 16 bar, outlet 0.5 to 10 bar.',
        '**Flow curve**: shows how the outlet pressure falls when the flow grows. A flatter curve is better.',
        '**Hysteresis**: the difference between setting from above and from below.',
        '**Relieving** or not.',
      ),
      faults(
        [
          'The pressure rises slowly at rest',
          'Dirt on the seat: it leaks through',
          'Clean it, and check the filter before it',
        ],
        [
          'The pressure falls when the machine runs',
          'The regulator is too small',
          'The flow curve',
        ],
        [
          'Air hisses from the regulator',
          'A relieving one that lets out a surplus, or a broken membrane',
          'Is something pushing pressure back?',
        ],
        [
          'The cylinder does not return',
          'No way back for the air',
          'Check valve beside the regulator',
        ],
      ),
      exercise(
        'Full force out, reduced force in.',
        [
          'Double-acting cylinder with a 5/2 push button valve.',
          'Put a pressure reducing valve between port 2 and the rod end, set to 3 bar, and a check valve beside it that lets the air back.',
          'Run Flow simulation and read the air used in a cycle, with 3 and with 6 bar.',
        ],
        'the force out is unchanged, the return is weaker, and each cycle takes less air. Without the check valve the air on the rod side is trapped when the rod is to go out.',
      ),
    ],
    questions: [
      [
        'Why do you set a regulator from below?',
        'Friction in the valve then does not give a false value.',
      ],
      [
        'How much air is saved on a stroke when the pressure goes from 6 to 4 bar?',
        '(7 − 5) / 7 = 29 %.',
      ],
    ],
  },
  quickexhaust: {
    sections: [
      {
        heading: 'What the tube means',
        paragraphs: [
          'A tube of 5 metres with 4 mm inside diameter holds 63 cm³, almost as much as a 32 mm cylinder with 100 mm stroke (80 cm³). Without the quick-exhaust valve the air from the cylinder must be pushed through the whole tube. With it, only the air in the tube itself goes back that way, and the cylinder does not have to wait for it.',
        ],
      },
      {
        heading: 'Is a faster cylinder a faster machine?',
        paragraphs: [
          'Look at the whole cycle before you speed anything up. If the stroke takes 0.3 seconds and the rest of the cycle 4 seconds, half the stroke time saves less than 4 %. Movements that can overlap in time often give more, without any extra wear.',
        ],
      },
      dataSheet(
        '**Flow 2 → 3**: should be clearly larger than that of the directional valve.',
        '**Lowest pressure**: often 0.5 bar. Below that the seal does not switch properly.',
        '**Noise level**, with and without a silencer.',
      ),
      faults(
        [
          'No difference in speed',
          'The tube was not the problem, or it sits at the wrong end',
          'Which chamber is emptied in that direction',
        ],
        [
          'Air leaks from 3 during filling',
          'Too slow pressure rise on 1, or a worn seal',
          'Throttle before the valve',
        ],
        [
          'The throttle no longer works',
          'The exhaust air passes out before it reaches the throttle',
          'Order: cylinder, throttle, quick exhaust',
        ],
      ),
      exercise(
        'Measure what it gives.',
        [
          'Double-acting cylinder, 200 mm stroke, with a 5/2 push button valve in Flow simulation.',
          'Note the time for the stroke out in Diagrams.',
          'Put a quick-exhaust valve at the rod end, and run again.',
          'Look at the speed when the piston reaches the end.',
        ],
        'the stroke is shorter in time, but the speed at the end is higher. The energy grows with the square of that speed, so cushioning has to be considered at the same time.',
      ),
    ],
    questions: [
      [
        'Can a throttle placed between the directional valve and the quick-exhaust valve set the exhaust speed?',
        'No. The air has already left through port 3.',
      ],
      [
        'The stroke is 0.3 s of a 4 s cycle. Is it worth halving?',
        'Hardly: it saves 0.15 s, less than 4 %.',
      ],
    ],
  },
  flowmeter: {
    sections: [
      {
        heading: 'From flow to kronor, euros or dollars',
        paragraphs: [
          'A machine uses 200 l/min on average, 2000 hours a year. That is 0.2 m³ · 60 · 2000 = 24 000 m³. A compressor often needs about 0.11 kWh for each cubic metre at 6 to 7 bar, so it takes around **2600 kWh** a year. Multiply by your price for electricity. The same calculation for a leak shows why it pays to fix it: the leak runs all 8760 hours.',
        ],
      },
      {
        heading: 'How flow is measured',
        table: {
          head: ['Principle', 'How it works', 'Suits'],
          rows: [
            ['Float in a tube', 'The flow lifts a float in a cone', 'A quick look'],
            ['Thermal', 'The flow cools a heated sensor', 'Compressed air, wide range'],
            ['Differential pressure', 'The drop over a restriction is measured', 'Large pipes'],
            ['Turbine', 'The flow turns a small wheel', 'Adding up a volume'],
          ],
        },
      },
      dataSheet(
        '**Measuring range**: below its lowest value the figure is unreliable. Leaks are easily missed.',
        '**Reference state**: normal litres can mean 0 °C or 20 °C. The difference is about 7 %.',
        '**Pressure drop** at full flow.',
        '**Straight pipe before it**, so that the flow is even.',
      ),
      faults(
        ['Shows flow at rest', 'Leakage after the meter', 'Shut off one part at a time'],
        [
          'Shows zero while the machine runs',
          'The air takes another way, or the flow is below the range',
          'The place of the meter',
        ],
        [
          'Higher consumption than last year',
          'Leaks, or someone has raised the pressure',
          'Regulator setting',
        ],
      ),
      exercise(
        'Which costs most: high pressure or long tubing?',
        [
          'Build a circuit with a flow meter after the source, a 5/2 valve and a double-acting cylinder.',
          'Note the litres for one double stroke at 6 bar.',
          'Lower the pressure to 4 bar with a pressure reducing valve and note again.',
          'Calculate the expected ratio: 5 / 7 = 71 %.',
        ],
        'the measured figure should be close to 71 %. Differences come from the volumes in lines, and from strokes that are not completely filled when they turn.',
      ),
    ],
    questions: [
      [
        'A leak takes 60 l/min all year round. How many cubic metres is that?',
        '0.06 · 60 · 8760 = about 31 500 m³.',
      ],
      [
        'Why does it matter whether normal litres refer to 0 or 20 °C?',
        'The same amount of air gets figures that differ by about 7 %.',
      ],
    ],
  },

  // ------------------------------------------------------------------ electrical
  elecsupply: {
    sections: [
      {
        heading: 'Voltage drop in long cables',
        paragraphs: [
          'A valve takes 0.5 A, 50 metres from the cabinet, through a 0.75 mm² copper cable. The current goes both ways, so the length is 100 metres.',
        ],
        list: [
          'Resistance: 0.0175 · 100 / 0.75 = 2.3 Ω.',
          'Voltage drop: 2.3 · 0.5 = 1.2 V.',
          'Left at the valve: 22.8 V, or 95 %. A tolerance of ±10 % allows it.',
        ],
        after: [
          'Four such valves on the same pair of wires would lose 4.7 V, and none of them would work reliably.',
        ],
      },
      {
        heading: 'Choosing the power supply',
        list: [
          'Add up the current of everything that can be on at the same time.',
          'Add 20 to 30 % as a margin.',
          'Divide into groups with a fuse each, so that a fault in one place does not turn everything off.',
          'Feed the valves separately from the sensors and the PLC. Then the valves can be shut off at an emergency stop while the PLC still knows what is going on.',
        ],
      },
      faults(
        [
          'Everything is dead',
          'Main fuse or power supply',
          '24 V between + and 0 V in the cabinet',
        ],
        [
          'One branch is dead',
          'Its fuse, contact or a loose terminal',
          'Follow the voltage along the branch',
        ],
        [
          'Works when it wants to',
          'Loose connection, or voltage drop when much is on',
          'Measure while the fault is there',
        ],
        [
          'The fuse blows at once',
          'Short circuit, often a diode the wrong way round',
          'Disconnect the loads one at a time',
        ],
      ),
      exercise(
        'Find the fault with method.',
        [
          'Build a branch: +24 V, NC button, NO button, contact, lamp, 0 V.',
          'Ask someone to remove one wire, or do it yourself with your eyes on something else.',
          'Run the simulation. Wires connected to +24 V turn amber.',
          'Follow the colour from the left until it ends.',
        ],
        'the fault is where the amber ends although everything should conduct. The voltmeter on a real machine gives the same information, one point at a time.',
      ),
    ],
    questions: [
      [
        'Why is the length doubled when calculating voltage drop?',
        'The current goes to the load and back again.',
      ],
      [
        'Why feed valves and PLC separately?',
        'So that the valves can be shut off without the PLC losing its power.',
      ],
    ],
  },
  elecbutton: {
    sections: [
      {
        heading: 'Colours and markings',
        table: {
          head: ['Colour', 'Usual meaning'],
          rows: [
            ['Green, white', 'Start, on'],
            ['Red, black', 'Stop, off'],
            ['Red on a yellow background', 'Emergency stop, nothing else'],
            ['Blue', 'Reset, required action'],
            ['Yellow', 'Step in at an abnormal state'],
          ],
        },
        after: ['The colours follow IEC 60204-1. The symbols **I** and **O** mean on and off.'],
      },
      {
        heading: 'Contacts bounce',
        paragraphs: [
          'When a contact closes, it bounces for a few milliseconds and gives several short pulses. A relay is too slow to notice. A PLC that counts presses could count three instead of one, so its inputs have a filter, often 3 to 10 ms.',
        ],
      },
      faults(
        [
          'Nothing happens',
          'Broken wire or wrong type of contact',
          'Measure on both sides while pressing',
        ],
        [
          'The machine stops by itself',
          'Loose wire in the stop circuit',
          'All NC contacts: they carry current all the time',
        ],
        ['The function is reversed', 'NO and NC mixed up', 'Contact numbers: 1-2 is NC, 3-4 is NO'],
        [
          'Does not let go',
          'The button has a detent, or the contact has welded',
          'Turn or pull the button',
        ],
      ),
      exercise(
        'Start from two places, stop from two places.',
        [
          'Decide first: which buttons go in series, and which in parallel?',
          'Build: +24 V, stop 1 (NC), stop 2 (NC), start 1 (NO) with start 2 (NO) beside it, coil K1, 0 V.',
          'Put an NO contact K1 beside the start buttons.',
          'Let a second contact K1 light a lamp.',
        ],
        'stops in series, starts in parallel. Any stop breaks, any start makes. More places just mean more of the same.',
      ),
    ],
    questions: [
      ['How are three stop buttons connected?', 'NC contacts in series.'],
      ['How are three start buttons connected?', 'NO contacts in parallel.'],
      [
        'Why does a PLC filter its inputs?',
        'Contacts bounce, and one press could be seen as several.',
      ],
    ],
  },
  eleccontact: {
    sections: [
      {
        heading: 'From air diagram to contact diagram',
        table: {
          head: ['In pneumatics', 'In the electric diagram'],
          rows: [
            ['3/2 valve, normally closed', 'NO contact'],
            ['3/2 valve, normally open', 'NC contact'],
            ['AND valve', 'Contacts in series'],
            ['OR valve', 'Contacts in parallel'],
            ['Bistable 5/2 valve', 'Relay with self-holding'],
            ['Time delay valve', 'Time relay'],
          ],
        },
        after: [
          'Watch the words: a normally **closed** valve does not let air through, but a normally **closed** contact does let current through. For valves "closed" means shut, for contacts that the circuit is closed.',
        ],
      },
      {
        heading: 'What a contact can take',
        paragraphs: [
          'A contact is rated for a certain current, and for coils it is lower than for lamps or heaters, because of the voltage peak at switch-off. A small sensor contact (reed) may only take some tenths of an ampere. Let it control a relay, and let the relay control the load.',
        ],
      },
      faults(
        [
          'The contact never closes',
          'The name does not match',
          'The signal name against coil or sensor',
        ],
        ['Always closed', 'NC chosen, or a welded contact', 'The type at rest'],
        [
          'Sensor lights but the relay does not pull',
          'The contact cannot carry the current, or voltage is lost',
          'Voltage across the coil',
        ],
        [
          'The sensor flickers',
          'It sits at the edge of the piston magnet’s range',
          'Move it a few millimetres',
        ],
      ),
      exercise(
        'Translate an air circuit to electricity: start AND a0 sends the cylinder out, a1 brings it back.',
        [
          'Use a 5/2 solenoid valve with two coils, Y1 and Y2, and a cylinder with the sensors A0 and A1.',
          'Branch 1: +24 V, start button (NO), contact A0 (NO), solenoid Y1, 0 V.',
          'Branch 2: +24 V, contact A1 (NO), solenoid Y2, 0 V.',
          'Hold the start button and see what happens.',
        ],
        'the cylinder goes back and forth while the button is held. There is no overlap, as A0 opens as soon as the rod leaves. No relay is needed, since the valve remembers.',
      ),
    ],
    questions: [
      [
        'Which contact corresponds to a normally closed 3/2 valve?',
        'A normally open contact: neither passes anything on at rest.',
      ],
      [
        'Why let a small sensor control a relay instead of the valve?',
        'Its contact only stands a small current.',
      ],
    ],
  },
  elecchangeover: {
    sections: [
      {
        heading: 'Manual or automatic',
        paragraphs: [
          'One of the most common uses: the common terminal is fed with +24 V, one side goes to the manual buttons and the other to the automatic sequence. Both can never be live at once. That is guaranteed by the way the contact is built, not by a rule in a program.',
        ],
      },
      {
        heading: 'Changeover or two separate contacts?',
        table: {
          head: ['', 'Changeover', 'One NO and one NC'],
          rows: [
            ['Terminals', '3', '4'],
            ['Common supply', 'Always', 'Not necessary'],
            ['Can switch two different voltages', 'No', 'Yes'],
            ['Typical marking', '11, 12, 14', '13-14 and 21-22'],
          ],
        },
      },
      faults(
        ['Both sides are dead', 'No voltage on the common terminal', 'Terminal 11'],
        ['Only one side works', 'A burnt contact surface', 'Measure both 11-12 and 11-14'],
        [
          'The functions are reversed',
          '12 and 14 swapped',
          '12 is closed at rest, 14 when actuated',
        ],
      ),
      exercise(
        'One lamp for "running" and one for "stopped".',
        [
          'A push button with detent controls relay coil K1.',
          'A changeover contact K1 has +24 V on its common terminal.',
          'Connect a green lamp to the side that is closed when K1 is on, and a white lamp to the other.',
          'Then take the power from K1 by removing a wire in its branch.',
        ],
        'exactly one lamp is lit at all times. With the wire removed the white one is lit: a fault shows as stopped, which is the truth.',
      ),
    ],
    questions: [
      ['Which terminals conduct at rest on a contact marked 11, 12, 14?', '11 and 12.'],
      [
        'Why can the two sides never be live at the same time?',
        'There is one moving contact, and it can only touch one side.',
      ],
    ],
  },
  elecrelay: {
    sections: [
      {
        heading: 'Drop-out and holding',
        paragraphs: [
          'A relay needs more voltage to pull in than to stay in. A 24 V relay often pulls at about 17 V and lets go only at 3 to 5 V. A short dip in the supply therefore does not matter, but a small leakage current from an electronic output can keep a relay in when it should have let go.',
        ],
      },
      {
        heading: 'Step chain: a sequence with relays',
        paragraphs: ['One relay for each step. Each relay:'],
        list: [
          'is turned on by the previous step’s relay **and** the sensor that ends that step',
          'holds itself',
          'is turned off by the next step’s relay, through an NC contact',
        ],
        after: [
          'The outputs are controlled by the step relays alone. The pattern is the same whatever the machine does, so it is easy to extend and to find faults in. The same idea is used in PLC programs and in SFC.',
        ],
      },
      faults(
        [
          'Pulls but does not hold',
          'The holding contact is missing or wrongly placed',
          'Contact K1 beside the start button',
        ],
        [
          'Hums or chatters',
          'Voltage too low, or the coil breaks its own supply',
          'Voltage, and NC contacts of its own in the branch',
        ],
        [
          'Does not let go',
          'Welded contact, or leakage current',
          'Pull the relay out of its socket',
        ],
        [
          'The machine starts by itself at power-on',
          'A switch instead of self-holding',
          'The start function',
        ],
      ),
      exercise(
        'What does a relay do that breaks its own current?',
        [
          'Think first: +24 V, an NC contact K1, coil K1, 0 V.',
          'At rest the contact is closed, so the coil gets current.',
          'The relay pulls, and its contact opens. The coil loses its current.',
          'The relay lets go, and the contact closes again.',
        ],
        'a real relay chatters as fast as it can. That is how the old electric bell works. In a machine it is always a fault. The simulation cannot show it: it looks for a state where everything agrees, and here there is none. In a PLC the same mistake gives an output that changes in every scan.',
      ),
    ],
    questions: [
      [
        'Which three rules does each relay in a step chain follow?',
        'Turned on by the previous step and its sensor, holds itself, turned off by the next step.',
      ],
      [
        'Why does a relay not let go at a short voltage dip?',
        'It takes much less voltage to hold than to pull in.',
      ],
    ],
  },
  elecsolenoid: {
    sections: [
      {
        heading: 'Naming that helps',
        paragraphs: [
          'Coils are called Y, relays K, buttons S, lamps P (formerly H) and sensors B (formerly S). With the same names in both diagrams you can jump between them: Y1 in the electric diagram is Y1 on the valve in the pneumatic one. Write the name on the real connector as well.',
        ],
      },
      {
        heading: 'What the coil draws',
        list: [
          'Current: I = P / U. A 2.5 W coil at 24 V takes 0.10 A.',
          'Resistance: R = U / I = 240 Ω. An ohmmeter shows at once whether the coil is broken (endless) or short-circuited (near zero).',
          'Ten such valves on at once take 1 A. That may be more than one group of PLC outputs can give together.',
        ],
      },
      faults(
        [
          'Name in red on the canvas',
          'Two valves share the coil name',
          'Rename one, unless it is intended',
        ],
        [
          'Current but no movement in the diagram',
          'The name does not match any valve',
          'Y1 on both, with the same spelling',
        ],
        [
          'Both Y1 and Y2 are on',
          'Interlock missing',
          'NC contact of the one in the branch of the other',
        ],
        [
          'The valve switches back too early',
          'A single coil without self-holding',
          'Is the button still pressed?',
        ],
      ),
      exercise(
        'Interlock two coils.',
        [
          'Use a 5/2 valve with two coils, two buttons and two relays: K1 for out and K2 for in.',
          'Put an NC contact K2 in the branch of K1, and an NC contact K1 in the branch of K2.',
          'Let K1 control Y1 and K2 control Y2.',
          'Ctrl+click both buttons, one just before the other. They stay in while Ctrl is down.',
        ],
        'the first one wins, and the other relay cannot pull until the first has let go. Y1 and Y2 are never on together.',
      ),
    ],
    questions: [
      [
        'An ohmmeter shows endless resistance over a coil. What does it mean?',
        'The coil is broken.',
      ],
      ['Ten coils of 2.4 W at 24 V are on. What current do they take together?', '10 · 0.1 = 1 A.'],
    ],
  },
  eleclamp: {
    sections: [
      {
        heading: 'Filament lamp or LED?',
        table: {
          head: ['', 'Filament lamp', 'LED'],
          rows: [
            ['Current at 24 V', 'Often 50 to 200 mA', 'Some 5 to 20 mA'],
            ['Life', 'About 1000 to 5000 hours', 'Often over 50 000 hours'],
            ['Polarity', 'Does not matter', 'Matters, unless it has a rectifier'],
            ['Leakage current', 'Not visible', 'Can make it glow faintly'],
          ],
        },
        after: [
          'A faintly glowing LED is thus not always a fault in the logic. It can be the small current that an electronic output lets through when it is off.',
        ],
      },
      {
        heading: 'What to tell the operator',
        list: [
          'Show what is needed to go on: "close guard" is better than "fault".',
          'Use a steady light for a state, and a flashing one for something that calls for action.',
          'Do not depend on colour alone. Some people cannot tell red from green, so use position or text as well.',
          'Few lamps that mean something are better than many that nobody looks at.',
        ],
      },
      faults(
        [
          'Dark though it should be lit',
          'Broken lamp, or no voltage',
          'Swap the lamp with one that works',
        ],
        [
          'Glows faintly',
          'Connected in series with something, or leakage current',
          'The voltage across the lamp',
        ],
        [
          'Lit all the time',
          'It sits before the contact instead of after',
          'Where in the branch it is connected',
        ],
      ),
      exercise(
        'Show with lamps where a cylinder is.',
        [
          'Place a cylinder with the sensors A0 and A1.',
          'Branch 1: contact A0 (NO) and lamp "In". Branch 2: contact A1 (NO) and lamp "Out".',
          'Branch 3: contact A0 (NC), contact A1 (NC) and lamp "Moving".',
          'Run the cylinder back and forth.',
        ],
        'the third lamp is lit when neither sensor is reached: NOT a0 AND NOT a1. If it stays lit when the machine has stopped, the cylinder is stuck on the way.',
      ),
    ],
    questions: [
      [
        'How do you make a lamp that is lit while the cylinder is between its end positions?',
        'NC contacts of A0 and A1 in series.',
      ],
      ['Why should a lamp not depend on colour alone?', 'Not everyone can tell the colours apart.'],
    ],
  },
  plc: {
    sections: [
      {
        heading: 'From relay diagram to program',
        table: {
          head: ['Relay diagram', 'Function block', 'Boolean algebra'],
          rows: [
            ['Contacts in series', 'AND', 'A · B'],
            ['Contacts in parallel', 'OR', 'A + B'],
            ['NC contact', 'NOT', 'NOT A'],
            ['Self-holding', 'The output back to an OR, or SR/RS', 'Q = (start + Q) · NOT stop'],
            ['Time relay', 'TON or TOF', '–'],
          ],
        },
        after: [
          'The difference is **when**: relay branches work at the same time, a program one line after the other, over and over again.',
        ],
      },
      {
        heading: 'What happens if…',
        paragraphs: [
          'A program should be tested for what goes wrong, not only for what goes right. Ask these questions about each step:',
        ],
        list: [
          'What happens if the sensor never comes? Start a timer with each movement, and give an alarm if it runs out.',
          'What happens if the power goes and comes back? Outputs should be off until someone starts.',
          'What happens if both end position sensors are on at once? That is impossible, so one of them is broken.',
          'What happens if someone moves a cylinder by hand?',
        ],
      },
      {
        heading: 'Step by step with a memory for each step',
        paragraphs: [
          'For A+ B+ B− A− with bistable valves, use one memory (SR or RS) for each step:',
        ],
        table: {
          head: ['Step', 'Set by', 'Reset by', 'Output'],
          rows: [
            ['1', 'Start AND a0 AND b0', 'Step 2', 'A+'],
            ['2', 'Step 1 AND a1', 'Step 3', 'B+'],
            ['3', 'Step 2 AND b1', 'Step 4', 'B−'],
            ['4', 'Step 3 AND b0', 'a0', 'A−'],
          ],
        },
        after: [
          'No signal overlap is possible: only one step is active at a time, so the output of the previous step is off. This is the cascade idea without a single extra valve. The example needs five inputs, start and four sensors, so it is one for the paper: the PLC in PneuGineer has four.',
        ],
      },
      faults(
        ['The input lamp is dark', 'Sensor, wire or supply', 'Voltage at the terminal'],
        [
          'Input lit, output dark',
          'A condition in the program is not met',
          'Follow the logic back from the output',
        ],
        [
          'Output lit, valve dead',
          'L+ to the outputs missing, wire or coil',
          'Voltage at the output terminal',
        ],
        [
          'The output flickers',
          'It switches itself off in every other round',
          'NOT and feedback in the logic',
        ],
      ),
      exercise(
        'Start, stop and a delay.',
        [
          'Connect a start button (NO) to I0.0, a stop button (NC) to I0.1 and a solenoid Y1 to Q0.0.',
          'Program: Q0.0 = (I0.0 OR Q0.0) AND I0.1. Note: no NOT, since the stop button is NC.',
          'Add a TON of 2 seconds from Q0.0 to a second output Q0.1, with a lamp.',
          'Remove the wire from the stop button while the machine is running.',
        ],
        'the machine stops when the wire is removed, just as if someone had pressed stop. With an NO button and a NOT it would have gone on, and nobody would have noticed the fault.',
      ),
    ],
    questions: [
      [
        'How can a program notice that a cylinder has got stuck?',
        'With a timer that starts with the movement and gives an alarm if the sensor has not come in time.',
      ],
      [
        'Why does a step program have no signal overlap?',
        'Only one step is active at a time, and the previous one is reset.',
      ],
      [
        'Both a0 and a1 are on. What does that tell?',
        'That a sensor or its wire is faulty: the cylinder cannot be in both places.',
      ],
    ],
  },
  annotations: {
    sections: [
      {
        heading: 'A title block that answers questions',
        list: [
          'What does the drawing show, and which machine does it belong to?',
          'Who made it, and who has checked it?',
          'Which date or revision? Two versions without a date are worse than none.',
          'Which sheet of how many?',
        ],
        after: [
          'In PneuGineer the page frame has fields for name, date, author, checked by and company.',
        ],
      },
      {
        heading: 'Writing a functional description',
        paragraphs: ['A good description follows the machine, not the components:'],
        list: [
          '**Starting position**: "A and B are in. The guard is closed."',
          '**Sequence**: "When S1 is pressed, A clamps the part. When a1 is reached, B drills."',
          '**Stop**: "At stop B returns. A keeps its grip."',
          '**Settings**: "Pressure 5 bar. Clamping time 2 s. Speed of B 50 mm/s."',
        ],
        after: [
          'Test it: let someone who has not seen the machine read it and tell you what will happen.',
        ],
      },
      exercise(
        'Document one of the example circuits (the arrow beside Open).',
        [
          'Give each valve and cylinder a name, and show the names.',
          'Write a note with starting position, sequence and settings.',
          'Turn on the page frame and fill in the title block.',
          'Export as PDF, and ask someone else to explain the circuit from the paper alone.',
        ],
        'whatever they ask you about is what is missing in the drawing.',
      ),
    ],
    questions: [
      [
        'Which four things should a functional description contain?',
        'Starting position, sequence, what happens at stop, and settings.',
      ],
      [
        'How do you test whether a description is good?',
        'Let someone who has not seen the machine tell you what will happen.',
      ],
    ],
  },
};
