import type { GuideDetails } from '../types';

export const LOGIC_AND_FLOW_DETAILS: Record<string, GuideDetails> = {
  and: {
    sections: [
      {
        heading: 'Following the air through one cycle',
        follows: 'How it works inside',
        list: [
          'A gets pressure. The shuttle is pushed over and closes A’s own way to the output.',
          'B gets pressure. Its way to the output is open, so the air from **B** gives the signal.',
          'B disappears. The output is vented back through B, and through the valve that sent it.',
        ],
        after: [
          'The signal that arrives **last** is thus the one that passes. If that signal is weak or far away, the output is weak too.',
        ],
      },
      {
        heading: 'Three ways to get AND',
        follows: 'Alternative: valves in series',
        table: {
          head: ['Method', 'Advantage', 'Drawback'],
          rows: [
            ['AND valve', 'Both signals stay free for other uses', 'One more component'],
            [
              'Two 3/2 valves in series',
              'No extra component',
              'The second one depends on the first',
            ],
            [
              '3/2 air-piloted: A on the pilot, B on port 1',
              'Can also amplify, if 1 has a strong supply',
              'Takes more space',
            ],
          ],
        },
      },
      {
        heading: 'More than two conditions',
        paragraphs: [
          'Connect the output of one AND valve to an input of the next. Three conditions need two valves, four need three.',
        ],
      },
      {
        heading: 'Typical conditions for start',
        list: [
          'Start is pressed **and** the cylinder is at its position of rest (a0).',
          'Start is pressed **and** the guard is closed.',
          'The previous step is done **and** a workpiece is present.',
        ],
        after: ['In Boolean algebra this is written S = A · B.'],
      },
    ],
    questions: [
      ['A has 6 bar and B has 4 bar. What is the pressure at the output?', '4 bar: the lower one.'],
      ['How many AND valves are needed for four conditions?', 'Three.'],
      [
        'Why is a0 often connected in AND with the start button?',
        'So that a new cycle cannot start until the cylinder is back.',
      ],
    ],
  },
  or: {
    sections: [
      {
        heading: 'Following the air through one cycle',
        follows: 'How it works inside',
        list: [
          'A gets pressure. The ball is pushed against B and closes it. The air goes from A to the output.',
          'A disappears. The output is vented back through A, as the ball still closes B.',
          'If B gets pressure instead, the ball moves over and closes A.',
        ],
      },
      {
        heading: 'Memory with an OR valve',
        paragraphs: ['Together with an air-piloted 3/2 valve it becomes a self-holding circuit:'],
        list: [
          'The start signal goes to one input of the OR valve, and its output to the pilot of the 3/2 valve.',
          'The output of the 3/2 valve goes to the cylinder, and also back to the other input.',
          'After a short press on start, the valve holds itself. A normally open stop valve in the return line breaks the hold.',
        ],
      },
      {
        heading: 'OR and exclusive OR',
        paragraphs: [
          'The valve gives a signal also when both inputs are on. A function that is on only when **exactly one** input is on is called exclusive OR (XOR). It needs several valves, or one block in a PLC.',
          'In Boolean algebra OR is written S = A + B.',
        ],
      },
      {
        heading: 'Typical uses',
        list: [
          'Start from two places',
          'Manual **or** automatic operation',
          'Return after the end position **or** after an interruption',
        ],
      },
    ],
    questions: [
      ['A has 3 bar and B has 6 bar. What comes out?', '6 bar: the higher one.'],
      [
        'Why does it not work to join two push button valves with a T?',
        'The air escapes through the exhaust of the one that is not pressed.',
      ],
      [
        'Which two valves make a pneumatic self-holding circuit?',
        'An OR valve and an air-piloted 3/2 valve.',
      ],
    ],
  },
  timedelay: {
    sections: [
      {
        heading: 'Where the time comes from',
        follows: 'The three parts in the frame',
        paragraphs: [
          'Air flows through the throttle into the reservoir, and the pressure there rises. The time depends on three things: how far the throttle is open, how large the reservoir is, and at what pressure the valve switches.',
          'In PneuGineer the reservoir holds 20 cm³, and the valve switches at 3 bar and goes back at 1 bar. You set the time, and the program works out the throttle. The gap between 3 and 1 bar gives a clean switch, instead of a valve that flutters around one value.',
        ],
      },
      {
        heading: 'The four alternatives over time',
        follows: 'On-delay or off-delay, closed or open',
        table: {
          head: ['Type', 'When the signal comes', 'When the signal goes'],
          rows: [
            ['On-delay, NC', 'Waits, then on', 'Off at once'],
            ['On-delay, NO', 'Waits, then off', 'On at once'],
            ['Off-delay, NC', 'On at once', 'Waits, then off'],
            ['Off-delay, NO', 'Off at once', 'Waits, then on'],
          ],
        },
        after: [
          'The check valve decides which: its direction determines whether the reservoir **fills** slowly (on-delay) or **empties** slowly (off-delay). Look at it in the symbols above.',
        ],
      },
      {
        heading: 'Making a pulse from a long signal',
        follows: 'On-delay or off-delay, closed or open',
        paragraphs: [
          'Choose on-delay, normally open. Connect the long signal to both port 1 and port 10. The air first goes straight through, 1 → 2. After the set time the valve closes, and the output is vented although the signal remains.',
          'This is one of the ways to remove signal overlap: the limit valve stays pressed, but the memory valve only gets a short pulse. Make the pulse long enough for the valve to switch, but shorter than the time until the opposite signal comes.',
        ],
      },
      {
        heading: 'Typical uses',
        list: [
          'Holding a pressed or glued part for a few seconds',
          'Letting a cylinder settle before the next step',
          'Blowing air for a set time',
          'Shortening a signal',
        ],
      },
      {
        heading: 'Things that change the time in reality',
        list: [
          'Supply pressure',
          'Dirt in the narrow throttle',
          'Temperature',
          'Starting again before the reservoir has emptied',
        ],
        after: [
          'Count on a variation of several per cent. Use an electronic timer or a PLC when the time is critical.',
        ],
      },
    ],
    questions: [
      [
        'A cylinder is to stay out for 3 seconds and then return. Which type?',
        'On-delay, normally closed. a1 starts the time, and the output brings the cylinder back.',
      ],
      [
        'The signal is on for 1 second and the delay is 2 seconds. What does an on-delay NC valve do?',
        'Nothing. The reservoir is emptied before the valve switches.',
      ],
      [
        'How do you get a short pulse from a long signal?',
        'On-delay, normally open, with the signal to both 1 and 10.',
      ],
      [
        'The supply pressure falls. Is the time longer or shorter?',
        'Longer: the reservoir fills more slowly.',
      ],
    ],
  },
  counter: {
    sections: [
      {
        heading: 'Counting edges',
        follows: 'How it works',
        paragraphs: [
          'The counter reacts to the **change** from no pressure to pressure, called a rising edge. Between two pulses the signal must disappear completely. That is why a limit valve works well: the cylinder leaves it at every stroke.',
        ],
        table: {
          head: ['Event', 'Count', 'Output (preset 3)'],
          rows: [
            ['Reset', '0', 'Off'],
            ['Pulse 1', '1', 'Off'],
            ['Pulse 2', '2', 'Off'],
            ['Pulse 3', '3', 'On'],
            ['The pulse disappears', '3', 'Still on'],
            ['Reset', '0', 'Off'],
          ],
        },
      },
      {
        heading: 'Example: five strokes and stop',
        follows: 'Typical connection',
        list: [
          'Start switches a memory valve that lets the cylinder go back and forth.',
          'a1 gives a pulse to port 12 for each stroke. The preset is 5.',
          'At the fifth pulse the output opens and switches the memory valve back. The cylinder finishes its stroke and stops.',
          'The next press on start also gives a signal to port 10, and the count starts over.',
        ],
      },
      {
        heading: 'When should the reset come?',
        paragraphs: [
          'If the output resets its own counter, it is only on for a moment. That can be enough for a memory valve, but it is safer to let the **next start** reset it. Then the output remains until everyone who needs it has seen it.',
        ],
      },
      {
        heading: 'Which signal should be counted?',
        paragraphs: [
          'Count something that proves that the work has been done. a1 counts finished strokes. The start signal would count attempts, also those where the cylinder got stuck.',
        ],
      },
    ],
    questions: [
      ['The signal on 12 is on for ten seconds. How much is counted?', 'One.'],
      ['What happens with a pulse on 12 while 10 has pressure?', 'It is not counted.'],
      [
        'Why is a1 a better signal to count than the start button?',
        'It shows that the stroke was completed.',
      ],
    ],
  },
  pressuresequence: {
    sections: [
      {
        heading: 'How the pressure changes during clamping',
        follows: 'Typical use',
        list: [
          'The cylinder starts. The pressure behind the piston rises until it moves.',
          'During the movement the pressure stays fairly low: just enough for friction and load.',
          'The piston meets the workpiece and stops. The volume no longer grows.',
          'The pressure climbs to the supply pressure. On the way it passes the set value, and the valve switches.',
        ],
        after: [
          'The set pressure therefore corresponds to a clamping force: **F = p · A**. For a 32 mm piston, 4 bar means about 320 N.',
        ],
      },
      {
        heading: 'Example of a setting',
        follows: 'Setting the switching pressure',
        paragraphs: [
          'A 40 mm cylinder is to clamp with at least 500 N before drilling starts. Area 1257 mm², so p = 500 / 1257 = 0.4 N/mm² = **4 bar**. With a supply of 6 bar there is good margin above, and the pressure during a meter-in movement is normally well below. The setting works.',
        ],
      },
      {
        heading: 'The pilot in this valve',
        paragraphs: [
          'The pressure on 12 does not move the main valve itself. It opens a small adjustable valve, and air from **port 1** then switches the 3/2 valve: an internal pilot. That is why the valve must have supply on port 1, and why it switches distinctly even when the pressure on 12 rises slowly.',
        ],
      },
      {
        heading: 'Relatives',
        table: {
          head: ['Component', 'What it does'],
          rows: [
            ['Pressure sequence valve', 'Gives an air signal at a set pressure'],
            ['Pressure switch', 'Gives an electric signal at a set pressure'],
            ['Pressure reducing valve', 'Limits the pressure after it'],
            [
              'Pressure relief valve',
              'Opens to the atmosphere when the pressure before it gets too high',
            ],
          ],
        },
        after: [
          'The symbols look alike. See which side the dashed line comes from: the inlet for a relief or sequence valve, the outlet for a reducing valve.',
        ],
      },
    ],
    questions: [
      ['Which force does 3 bar mean on a 50 mm piston?', '1963 mm² · 0.3 = 589 N.'],
      [
        'Why is meter-out a problem together with this valve?',
        'The pressure behind the piston is then high already during the movement, and the valve switches too early.',
      ],
      [
        'What does the valve prove, and what does it not prove?',
        'That the pressure has been reached, but not that the cylinder is in the right place.',
      ],
    ],
  },
  check: {
    sections: [
      {
        heading: 'With or without a spring',
        follows: 'How it works',
        paragraphs: [
          'Many real check valves have a weak spring that holds the ball against its seat. It closes faster and in any mounting position, but needs a small **opening pressure**, often some tenths of a bar. Without a spring the backflow itself closes the valve.',
        ],
      },
      {
        heading: 'Pilot-operated check valve',
        paragraphs: [
          'A check valve with an extra pilot port, which can lift the ball and let air back through. Mounted directly on a cylinder port it **locks the air in the cylinder** if a tube breaks, and opens only when the directional valve gives a signal for the opposite direction. Used for hanging loads. It is not in the library, but you will meet it on real machines.',
        ],
      },
      {
        heading: 'Three circuits with a check valve',
        list: [
          '**Around a throttle**: throttled one way, free the other. The two built together are the one-way flow control valve.',
          '**Around a pressure reducing valve**: reduced pressure into the cylinder, and a free way out.',
          '**Before a tank**: the tank keeps its pressure if the network pressure drops, and can supply a last safe movement.',
        ],
      },
      {
        heading: 'Trapped air is stored energy',
        paragraphs: [
          'A part of the circuit behind a check valve still has pressure after the supply is shut off. In a real machine there must be a way to vent it before anyone works there.',
        ],
      },
    ],
    questions: [
      [
        'Which way does air pass through the symbol?',
        'From the side where the V has its point: there the air pushes the ball away from its seat. From the other side it presses the ball into the V.',
      ],
      [
        'What are a check valve and a throttle side by side called?',
        'A one-way flow control valve.',
      ],
      [
        'What must you think of before opening a circuit with a check valve?',
        'There may be trapped pressure behind it.',
      ],
    ],
  },
  throttle: {
    sections: [
      {
        heading: 'What happens in the narrow passage',
        follows: 'It limits flow, not pressure',
        paragraphs: [
          'The air speeds up through the narrowing, and some of its pressure is lost there. The pressure drop depends on the flow: much flow, large drop. No flow, no drop. That explains why a cylinder standing still gets full pressure even through an almost closed throttle.',
          'If the pressure after it is low enough, the flow is choked and depends only on the setting and the pressure **before** it. This is why throttled exhaust gives such a steady speed: the pressure in the emptying chamber stays nearly constant, and so does the flow.',
        ],
      },
      {
        heading: 'Percent is not speed',
        follows: 'Flow %',
        paragraphs: [
          'Flow % scales the component’s flow rating C. Half the setting does not automatically mean half the speed, as valve, tubing and fittings also resist. The throttle only takes over when it is clearly the narrowest place. Compare 100, 50, 25 and 10 %: the difference is small at first and large at the end.',
        ],
      },
      {
        heading: 'Where the throttle should be placed',
        follows: 'Where to put it',
        table: {
          head: ['Place', 'Effect'],
          rows: [
            ['On port 3 of a 5/2 valve', 'Slows the rod on its way out (meter-out)'],
            ['On port 5 of a 5/2 valve', 'Slows the rod on its way in (meter-out)'],
            [
              'On port 1 of the valve',
              'Slows both directions, meter-in. The supply pressure to the valve sags as well',
            ],
            ['Between valve and cylinder', 'Slows both directions, partly in and partly out'],
          ],
        },
      },
      {
        heading: 'Adjusting on a real machine',
        list: [
          'Start with the throttle nearly closed, and open it little by little.',
          'Set one direction at a time.',
          'Lock the screw when the speed is right.',
          'If the movement becomes jerky at very low speed, the limit is friction and not the throttle.',
        ],
      },
    ],
    questions: [
      [
        'Why does a throttled cylinder still reach full force?',
        'When it stops there is no flow, and without flow there is no pressure drop.',
      ],
      [
        'Which port do you throttle to slow the rod on its way in?',
        'Port 5, where the cap side is emptied through 4 → 5.',
      ],
      [
        'The setting goes from 100 to 80 %, but the speed hardly changes. Why?',
        'Something else, such as the valve or the tubing, is still the narrowest place.',
      ],
    ],
  },
  oneway: {
    sections: [
      {
        heading: 'Reading the symbol',
        follows: 'How it works',
        paragraphs: [
          'Two paths side by side: the narrowing with an arrow across it (adjustable throttle) and the ball in its seat (check valve). Ask for each direction: does the air push the ball away from the seat or into it? Away means free flow. Into means that everything must go through the throttle.',
        ],
      },
      {
        heading: 'What happens in the cylinder',
        follows: 'Meter-out or meter-in',
        paragraphs: [
          '**Meter-out**: the air into the cylinder is free, so full pressure is quickly built up behind the piston. The air on its way out is held back. Piston between two stiff cushions: even movement, also if the load pulls.',
          '**Meter-in**: the air on its way out is free, so that chamber is almost empty. The one behind the piston fills slowly. When the piston breaks loose the volume grows, the pressure sinks, and it stops again. A load that pulls simply runs ahead.',
          'Turn the valve around in Flow simulation and compare the pressure curves in Diagrams.',
        ],
      },
      {
        heading: 'When meter-in is right',
        follows: 'Meter-out or meter-in',
        list: [
          'Single-acting cylinders going out: there is no exhaust air to throttle.',
          'Very small cylinders with short strokes, where the exhaust side holds too little air to brake with.',
          'Together with a pressure sequence valve, which needs low pressure during the movement.',
          'To avoid a violent first stroke when the exhaust side is empty.',
        ],
      },
      {
        heading: 'Where to mount it',
        paragraphs: [
          'As close to the cylinder as possible, often screwed directly into its port. The air in the tube between cylinder and throttle acts as a spring: the longer the tube, the softer the control.',
        ],
      },
    ],
    questions: [
      [
        'Which valve sets the speed out with meter-out?',
        'The one at the rod end (B), since the air leaves there.',
      ],
      [
        'How can you tell from the symbol which way is free?',
        'It is the direction in which the air pushes the ball away from its seat.',
      ],
      [
        'A load hangs from the rod and pulls it out. Meter-in or meter-out?',
        'Meter-out. With meter-in nothing holds the load back.',
      ],
      [
        'Why does meter-in often give jerky movement?',
        'The pressure behind the piston sinks each time it moves and has to build up again.',
      ],
    ],
  },
  reducer: {
    sections: [
      {
        heading: 'A balance that adjusts itself',
        follows: 'How it works',
        paragraphs: [
          'Inside, a spring pushes a disc open while the outlet pressure presses on a membrane to close it. The two forces balance at the set pressure. The valve does not measure and decide: the balance itself **is** the control. More air used gives lower outlet pressure, which gives a wider opening.',
          'Under strong flow the outlet pressure is somewhat lower than when nothing flows. In the simulation the valve closes gradually over the last 0.3 bar.',
        ],
      },
      {
        heading: 'Setting the pressure for a force: an example',
        follows: 'Pressure and force',
        paragraphs: [
          'A 50 mm cylinder presses a lid, and the force may be at most 600 N. Area 1963 mm². p = 600 / 1963 = 0.306 N/mm², so set **3 bar**, which gives 589 N.',
          'The air consumption follows the absolute pressure: (3 + 1) / (6 + 1) = 57 % of what 6 bar needs, a saving of about 43 % for each stroke.',
        ],
      },
      {
        heading: 'Relieving and non-relieving',
        follows: 'Air does not go back through it',
        paragraphs: [
          'A **relieving** regulator has a small opening to the atmosphere. If the outlet pressure gets too high, for example because someone lowers the setting or a load presses on the cylinder, it lets the surplus out. A **non-relieving** one, like this, keeps it. Regulators in air service units are normally relieving.',
        ],
      },
      {
        heading: 'Where in the circuit?',
        table: {
          head: ['Place', 'Result'],
          rows: [
            ['Before port 1 of the valve', 'Reduced pressure in both directions. Simple and usual'],
            [
              'Between port 4 and the cap side, with a check valve beside it',
              'Reduced force out, full force in',
            ],
            [
              'Between port 2 and the rod side, with a check valve beside it',
              'Full force out, less air used on the way back',
            ],
          ],
        },
        after: [
          'If the valve is pilot-operated with internal pilot, remember that a low pressure on port 1 is also its pilot pressure. Choose external pilot, or reduce the pressure after the valve.',
        ],
      },
    ],
    questions: [
      ['What do you set for 300 N with a 40 mm piston?', '300 / 1257 = 0.24 N/mm², or 2.4 bar.'],
      [
        'The setting is 8 bar and the supply is 6 bar. What comes out?',
        '6 bar. The valve can only reduce.',
      ],
      [
        'Why does the cylinder need a check valve beside the reducer?',
        'The exhaust air cannot go backwards through a reducing valve.',
      ],
    ],
  },
  quickexhaust: {
    sections: [
      {
        heading: 'Why the air is slow to leave',
        follows: 'How it works',
        paragraphs: [
          'Without the valve, the exhaust air must pass the cylinder port, the whole tube, the directional valve and its silencer. All of that resists, and the pressure in front of the piston holds it back. With a quick-exhaust valve at the port only that short, wide way remains. The flow rating used here is C = 1.5, against 0.6 for a typical 5/2 valve (both before the scaling for teaching).',
        ],
      },
      {
        heading: 'Two positions in the symbol',
        follows: 'How it works',
        paragraphs: [
          'The dashed line from the inlet shows what controls the valve: the pressure on 1 holds the exhaust closed. When that pressure is gone, the way 2 → 3 opens by itself. In principle it is an OR valve used the other way round.',
        ],
      },
      {
        heading: 'How much faster?',
        paragraphs: [
          'It depends on what was the narrowest place. With long, thin tubing or a small valve the difference is large. With a short tube and a large valve it is hardly seen. Try a long line in Flow simulation and compare the time for a stroke in Diagrams.',
        ],
      },
      {
        heading: 'Consequences of high speed',
        list: [
          'The piston hits the end with more energy: it grows with the **square** of the speed. Use cushioning or a shock absorber.',
          'A lot of air comes out at once, right beside the cylinder. It is loud, so a silencer is needed.',
          'With an empty chamber in front of the piston there is nothing that brakes a load that pulls.',
        ],
      },
      {
        heading: 'Other uses',
        paragraphs: [
          'It also empties a tank or a signal line quickly, for example so that a pilot signal over a long distance disappears in time and does not overlap the next one.',
        ],
      },
    ],
    questions: [
      [
        'Which end do you mount it at for a faster stroke out?',
        'The rod end (B), which is emptied then.',
      ],
      [
        'Why should it be close to the cylinder?',
        'Otherwise the exhaust air still has to pass the long tube.',
      ],
      [
        'The speed doubles. What happens to the energy of the impact?',
        'It becomes four times as large.',
      ],
    ],
  },
  flowmeter: {
    sections: [
      {
        heading: 'Why flow is counted as free air',
        follows: 'The two figures',
        paragraphs: [
          'One litre at 6 bar contains seven times as much air as one litre at atmospheric pressure. To be able to compare, flow is counted as the volume the air **would have** at a reference state, called ANR: 20 °C and 1 bar absolute. This is also how compressors and valves are rated.',
          'To convert: volume at pressure · absolute pressure in bar = volume of free air. 10 l/min at 6 bar is 70 l/min of free air.',
        ],
      },
      {
        heading: 'Measuring the cost of a cycle',
        follows: 'Things to try',
        list: [
          'Place the meter directly after the source and choose Flow simulation.',
          'Run exactly one cycle and read the total in litres.',
          'Compare with the calculation: (cap volume + rod volume) · absolute pressure.',
          'The difference is mostly the tubing between valve and cylinder, which is also filled and emptied.',
        ],
      },
      {
        heading: 'What the curve tells',
        paragraphs: [
          'The flow is highest at the start of a stroke, when the chamber is empty and the pressure difference is largest. It then settles while the piston moves, and falls to zero when the chamber is full. **Average** consumption decides the size of the compressor, but the **peak** decides the size of valves and tubing.',
        ],
      },
      {
        heading: 'Finding leaks',
        paragraphs: [
          'On a real machine at rest the meter should show zero. If it does not, air is leaking. A single 1 mm hole at 6 bar lets out in the order of 60 to 70 l/min, day and night. In the simulation nothing leaks, but a line that has been left open shows up in the same way.',
        ],
      },
    ],
    questions: [
      [
        'The meter shows 70 l/min of free air in a line at 6 bar. How large is the volume in the line itself?',
        '70 / 7 = 10 l/min.',
      ],
      [
        'Why does the meter show more than the cylinder calculation?',
        'The tubing between valve and cylinder is filled each time too.',
      ],
      ['What does a negative figure mean?', 'The air flows from OUT to IN.'],
    ],
  },
};
