import type { GuideEntry } from './types';

const LOGIC = 'Logic & signal processing';
const FLOW = 'Flow control';

const OUT_32: Array<[string, string]> = [
  ['1', 'Supply air'],
  ['2', 'Output signal'],
  ['3', 'Exhaust'],
];

export const LOGIC_AND_FLOW_ENTRIES: GuideEntry[] = [
  {
    id: 'and',
    title: 'AND valve',
    category: LOGIC,
    types: ['andValve'],
    keywords: ['two-pressure valve', 'dual pressure', 'both'],
    symbol: { type: 'andValve' },
    intro: [
      'Gives a signal out only when **both** inputs have pressure. Also called a two-pressure valve. Used for conditions: "start is pressed **and** the cylinder is in".',
    ],
    ports: [
      ['1 and 1', 'The two input signals, called A and B on this page'],
      ['2', 'Output: on only when A and B are both on'],
    ],
    sections: [
      {
        heading: 'Truth table',
        table: {
          head: ['A', 'B', 'Output 2'],
          rows: [
            ['0', '0', '0'],
            ['1', '0', '0'],
            ['0', '1', '0'],
            ['1', '1', '1'],
          ],
        },
      },
      {
        heading: 'How it works inside',
        paragraphs: [
          'A small shuttle slides between the inputs. The first signal to arrive pushes it against its own seat and **shuts itself off**. When the other signal comes, it finds the way open and passes to the output.',
          'If the pressures differ, it is therefore the **lower** one that reaches the output.',
        ],
      },
      {
        heading: 'Alternative: valves in series',
        paragraphs: [
          'Two 3/2 valves after each other, 2 on the first to 1 on the second, also give AND. It saves a component, but the second valve then gets air only through the first, so its signal cannot be used for anything else.',
        ],
      },
    ],
    mistakes: [
      [
        'Taken for two-hand safety',
        'An AND valve does not notice a button that has been tied down. Two-hand control on real machines needs a certified unit that checks that both buttons are pressed at nearly the same time.',
      ],
    ],
    related: ['or', 'valve32button', 'valve32limit'],
  },
  {
    id: 'or',
    title: 'OR valve',
    category: LOGIC,
    types: ['orValve'],
    keywords: ['shuttle valve', 'either'],
    symbol: { type: 'orValve' },
    intro: [
      'Gives a signal out when **at least one** input has pressure. Also called a shuttle valve. Used when the same thing can be started from two places.',
    ],
    ports: [
      ['1 and 1', 'The two input signals, called A and B on this page'],
      ['2', 'Output: on when A or B, or both, are on'],
    ],
    sections: [
      {
        heading: 'Truth table',
        table: {
          head: ['A', 'B', 'Output 2'],
          rows: [
            ['0', '0', '0'],
            ['1', '0', '1'],
            ['0', '1', '1'],
            ['1', '1', '1'],
          ],
        },
      },
      {
        heading: 'How it works inside',
        paragraphs: [
          'A ball or shuttle is blown over against the input that has no pressure and closes it. The air then has only one way to go: to the output. With different pressures, the **higher** one gets through.',
        ],
      },
      {
        heading: 'Why not just a T-joint?',
        paragraphs: [
          'With two 3/2 push buttons joined by a T, the air from the pressed one escapes through port 3 of the other, which is at rest and vented. The OR valve closes that way out.',
        ],
      },
    ],
    mistakes: [
      [
        'More than two signals',
        'Use several OR valves after each other: the output of the first to an input of the next.',
      ],
    ],
    related: ['and', 'valve32button', 'check'],
  },
  {
    id: 'timedelay',
    title: 'Time delay valve',
    category: LOGIC,
    types: ['timeDelayValve'],
    keywords: ['timer', 'on-delay', 'off-delay', 'pulse', 'one-shot', 'TON', 'TOF', 'reservoir'],
    symbol: { type: 'timeDelayValve' },
    intro: [
      'A 3/2 valve that switches **some time after** it gets its signal. The time comes from air slowly filling a small tank, with no clock and no electricity.',
    ],
    ports: [['12 (10 when normally open)', 'The signal that starts the time'], ...OUT_32],
    sections: [
      {
        heading: 'The three parts in the frame',
        list: [
          'An **adjustable throttle** lets the signal air through slowly. It sets the time.',
          'A **reservoir** fills up behind it, so the pressure rises gradually.',
          'A **3/2 valve** switches when the pressure is high enough, here 3 bar.',
        ],
        after: [
          'A check valve beside the throttle lets the air pass freely the other way, so only one direction is delayed.',
        ],
      },
      {
        heading: 'On-delay or off-delay, closed or open',
        variants: [
          {
            title: 'On-delay, normally closed',
            text: '2 comes on when 12 has been on for the set time. If 12 goes away too early, nothing happens and the time starts over. The usual choice: "wait 2 seconds, then...".',
            symbol: { type: 'timeDelayValve', state: { offDelay: false, normallyOpen: false } },
          },
          {
            title: 'On-delay, normally open',
            text: '2 has air from the start and loses it after the time. Feed 1 and 10 from the same signal and a long signal becomes a short **pulse**.',
            symbol: { type: 'timeDelayValve', state: { offDelay: false, normallyOpen: true } },
          },
          {
            title: 'Off-delay, normally closed',
            text: '2 comes on at once with 12, and stays on for the set time after 12 has gone.',
            symbol: { type: 'timeDelayValve', state: { offDelay: true, normallyOpen: false } },
          },
          {
            title: 'Off-delay, normally open',
            text: '2 goes off at once with the signal, and comes back the set time after it has gone.',
            symbol: { type: 'timeDelayValve', state: { offDelay: true, normallyOpen: true } },
          },
        ],
        compare: ['offDelay', 'normallyOpen'],
      },
      {
        heading: 'How exact is it?',
        paragraphs: [
          'The set time holds at 6 bar. At a lower pressure the tank fills more slowly and the time gets longer, in Flow simulation as in reality. Where the time must be exact, a PLC timer is better.',
        ],
      },
    ],
    mistakes: [
      [
        'It never switches',
        'The signal is shorter than the delay, or below the switching pressure.',
      ],
      [
        'It switches, but nothing comes out',
        'Port 1 has no supply. The signal on 12 only controls the valve; it does not pass on to 2.',
      ],
    ],
    related: ['valve32air', 'pressuresequence', 'counter', 'plc'],
  },
  {
    id: 'counter',
    title: 'Counter',
    category: LOGIC,
    types: ['counter'],
    keywords: ['preset', 'count', 'reset', 'Z', 'Y', 'CTU'],
    symbol: { type: 'counter' },
    intro: [
      'Counts air pulses and gives a signal when it reaches a **preset number**. Used to repeat a movement a number of times, or to stop after a batch.',
    ],
    ports: [
      ['12 (Z)', 'Counting input: each new pulse adds one'],
      ['10 (Y)', 'Reset: sets the count to zero'],
      ...OUT_32,
    ],
    sections: [
      {
        heading: 'How it works',
        list: [
          'It counts when the pressure on 12 **arrives**. A signal that stays on counts once, however long it lasts.',
          'At the preset number the valve opens 1 → 2, and it stays open until the reset.',
          'While 10 has pressure nothing is counted.',
        ],
        after: [
          'The box shows the count so far and the preset. Stopping the simulation sets it to zero.',
        ],
      },
      {
        heading: 'Typical connection',
        paragraphs: [
          'Let the limit valve at the outer position send its signal to 12, so each stroke counts as one. Let the output stop the cycle, and the start button reset the counter.',
        ],
      },
    ],
    mistakes: [
      [
        'It stops at one',
        'The signal on 12 never goes away between strokes. It has to be vented to be counted again.',
      ],
      ['It does not count at all', '10 is still pressurized.'],
    ],
    related: ['valve32limit', 'timedelay', 'plc'],
  },
  {
    id: 'pressuresequence',
    title: 'Pressure sequence valve',
    category: LOGIC,
    types: ['pressureSequenceValve'],
    keywords: ['pressure switch', 'clamping', 'set pressure'],
    symbol: { type: 'pressureSequenceValve' },
    intro: [
      'A 3/2 valve that switches when a pressure has **risen to a set value**. It answers "is it clamped hard enough?", where a limit valve only answers "is it there?".',
    ],
    ports: [['12', 'The pressure to watch, for example the line to a cylinder'], ...OUT_32],
    sections: [
      {
        heading: 'How it works',
        paragraphs: [
          'The pressure on 12 works against an adjustable spring. When it wins, air from port 1 is let through to switch the 3/2 valve. When the pressure falls below the setting, the valve goes back.',
        ],
      },
      {
        heading: 'Typical use',
        paragraphs: [
          'While a cylinder moves, the pressure behind the piston is held down. When it meets the workpiece and stops, the pressure climbs to full. A sequence valve on that line signals when the clamping force has been reached, wherever the piston stopped, so workpieces of different sizes work.',
        ],
      },
      {
        heading: 'Setting the switching pressure',
        list: [
          'Too low: it switches while the cylinder is still moving.',
          'Too close to the supply pressure: it switches late, or not at all.',
          'Take the pressure where it is low during the movement. That means a line whose **supply** is throttled (meter-in). With throttled exhaust, the pressure behind the piston is high all the way.',
        ],
      },
    ],
    mistakes: [
      [
        'It switches too early',
        'The pressure in the line is already above the setting while the cylinder moves. Move the point where you measure, or raise the setting.',
      ],
      [
        'It is taken for proof of position',
        'Pressure also rises if the cylinder jams. Combine it with a limit valve if the position matters.',
      ],
    ],
    related: ['valve32limit', 'and', 'oneway', 'timedelay'],
  },
  {
    id: 'check',
    title: 'Check valve',
    category: FLOW,
    types: ['checkValve'],
    keywords: ['non-return', 'one way', 'ball'],
    symbol: { type: 'checkValve' },
    intro: [
      'Lets air through in **one direction** and stops it in the other. Also called a non-return valve.',
    ],
    ports: [
      ['IN (bottom)', 'Air can enter here'],
      ['OUT (top)', 'Air can leave here, but not come back'],
    ],
    sections: [
      {
        heading: 'How it works',
        paragraphs: [
          'Air from IN lifts a ball off its seat and passes. Air from OUT presses the ball against the seat and closes it. The harder the pressure, the tighter it closes.',
        ],
      },
      {
        heading: 'What it is used for',
        list: [
          'Keeping the pressure in a tank or a clamp if the supply disappears.',
          'Making a way around another component in one direction only, for example past a throttle or a pressure reducing valve.',
        ],
      },
    ],
    mistakes: [
      [
        'The cylinder gets stuck',
        'A check valve in a line to a cylinder also stops the air from coming back out, so the cylinder cannot return.',
      ],
      ['A signal stays on', 'In a signal line it traps the signal after the valve has let go.'],
    ],
    related: ['oneway', 'reducer', 'or'],
  },
  {
    id: 'throttle',
    title: 'Throttle valve',
    category: FLOW,
    types: ['throttleValve'],
    keywords: ['flow control', 'restrictor', 'speed', 'needle'],
    symbol: { type: 'throttleValve' },
    intro: [
      'An adjustable narrow passage that slows the air down **equally in both directions**. Less flow gives a slower cylinder.',
    ],
    ports: [['IN (bottom), OUT (top)', 'The two ends. It works the same either way round.']],
    sections: [
      {
        heading: 'Flow %',
        paragraphs: [
          'How far it is open: 100 % is fully open and 0 % is closed. Try 10 to 50 % to see a clear difference.',
        ],
      },
      {
        heading: 'It limits flow, not pressure',
        paragraphs: [
          'While air flows, the pressure after the throttle is lower. When the flow stops, the pressure slowly becomes the same on both sides. A cylinder standing still therefore gets full force, however tight the throttle is. To limit the force, use a pressure reducing valve.',
        ],
      },
      {
        heading: 'Where to put it',
        list: [
          'On an **exhaust port** (3 or 5) of a 5/2 valve: slows one direction of the cylinder, with even movement. Set that port to "Port" and let the OUT end of the throttle have a silencer.',
          'In the line to a cylinder it slows both directions. For one direction only, use a one-way flow control valve.',
        ],
      },
      {
        heading: 'Ends',
        paragraphs: [
          'Each end can be a port, an exhaust or a silencer. An open or silenced end lets the air out.',
        ],
        variants: [
          {
            title: 'Port at both ends',
            text: 'For use inside a line.',
            symbol: { type: 'throttleValve', state: { silencerIN: 'none', silencerOUT: 'none' } },
          },
          {
            title: 'Silencer at OUT',
            text: 'Exhaust throttle: screwed into an exhaust port.',
            symbol: {
              type: 'throttleValve',
              state: { silencerIN: 'none', silencerOUT: 'muffler' },
            },
          },
        ],
        compare: ['silencerIN', 'silencerOUT'],
      },
    ],
    mistakes: [
      [
        'The cylinder has the same force as before',
        'That is right. A throttle changes the speed, not the final pressure.',
      ],
    ],
    related: ['oneway', 'reducer', 'flowbasics'],
  },
  {
    id: 'oneway',
    title: 'One-way flow control valve',
    category: FLOW,
    types: ['oneWayFlowControlValve'],
    keywords: ['speed control', 'meter-in', 'meter-out', 'throttle check valve'],
    symbol: { type: 'oneWayFlowControlValve' },
    intro: [
      'A throttle and a check valve side by side. Air passes **freely one way** and is **throttled the other way**. It is the standard way to set the speed of a cylinder, one direction at a time.',
    ],
    ports: [
      ['IN (bottom)', 'Air entering here passes freely to OUT'],
      ['OUT (top)', 'Air entering here has to go through the throttle'],
    ],
    sections: [
      {
        heading: 'How it works',
        paragraphs: [
          'From IN to OUT the air lifts the check valve and goes past the throttle. From OUT to IN the check valve closes, and only the throttle is left. "Reverse flow %" sets how open it is.',
        ],
      },
      {
        heading: 'Meter-out or meter-in',
        table: {
          head: ['', 'Meter-out (throttle the exhaust)', 'Meter-in (throttle the supply)'],
          rows: [
            [
              'Turned so that',
              'IN faces the valve, OUT faces the cylinder',
              'OUT faces the valve, IN faces the cylinder',
            ],
            ['The air slowed', 'Leaving the cylinder', 'Entering the cylinder'],
            [
              'Movement',
              'Even: the piston is held between two pressures',
              'May jerk, and a pulling load runs away',
            ],
            [
              'Used for',
              'Nearly all double-acting cylinders',
              'Single-acting cylinders, and small volumes',
            ],
          ],
        },
        after: [
          'A single-acting cylinder has no exhaust air when it goes out, so there meter-in is the only way to slow that stroke.',
        ],
      },
      {
        heading: 'Which one sets which direction?',
        paragraphs: [
          'With meter-out it is easy to think backwards. The valve at the **rod end** (B) sets the speed **out**, because that is where the air leaves when the rod goes out. The one at the cap end (A) sets the speed in.',
        ],
      },
    ],
    mistakes: [
      [
        'The wrong direction became slow',
        'The valve is turned around, or it is the one at the other end you should adjust.',
      ],
      [
        'The cylinder does not move at all',
        'The reverse flow is set to 0 %. Then the air cannot leave.',
      ],
    ],
    related: ['cylinderdouble', 'throttle', 'check', 'quickexhaust'],
  },
  {
    id: 'reducer',
    title: 'Pressure reducing valve',
    category: FLOW,
    types: ['pressureReducingValve'],
    keywords: ['regulator', 'pressure regulator', 'set pressure', 'force'],
    symbol: { type: 'pressureReducingValve' },
    intro: [
      'Keeps the pressure after it at a **set value**, even if the supply is higher. Also called a pressure regulator. Used to limit the force of a cylinder, or to save air.',
    ],
    ports: [
      ['IN (bottom)', 'Supply, at full pressure'],
      ['OUT (top)', 'Reduced pressure'],
    ],
    sections: [
      {
        heading: 'How it works',
        paragraphs: [
          'The symbol shows a spring on one side and a dashed line from the outlet on the other. The spring holds the valve open. As the pressure after the valve rises, it pushes back through the dashed line, and at the set pressure the valve closes. When air is used and the pressure drops, it opens again.',
        ],
      },
      {
        heading: 'Pressure and force',
        paragraphs: [
          'The force follows the pressure directly. At 3 bar instead of 6, a cylinder has half the force. It also uses about 40 % less air for each stroke.',
        ],
      },
      {
        heading: 'It can only reduce',
        paragraphs: [
          'A setting at or above the supply pressure changes nothing. It cannot raise the pressure.',
        ],
      },
      {
        heading: 'Air does not go back through it',
        paragraphs: [
          'Here it passes air only from IN to OUT. Many real regulators are "relieving" and let out excess pressure after them; this one does not.',
        ],
      },
    ],
    mistakes: [
      [
        'The cylinder does not return',
        'The valve sits between the directional valve and the cylinder, so the exhaust air cannot get back. Put it before port 1, or add a check valve beside it for the return.',
      ],
      [
        'Used to control the speed',
        'Lower pressure also makes the cylinder weaker. Use a flow control valve for speed.',
      ],
    ],
    related: ['throttle', 'flowbasics', 'check', 'source'],
  },
  {
    id: 'quickexhaust',
    title: 'Quick-exhaust valve',
    category: FLOW,
    types: ['quickExhaustValve'],
    keywords: ['fast', 'speed', 'vent'],
    symbol: { type: 'quickExhaustValve' },
    intro: [
      'Lets the air out of a cylinder **right at the cylinder**, instead of all the way back through the tubing and the directional valve. The cylinder moves faster.',
    ],
    ports: [
      ['1', 'From the directional valve'],
      ['2', 'To the cylinder, as close as possible'],
      ['3', 'Exhaust'],
    ],
    sections: [
      {
        heading: 'How it works',
        list: [
          'Pressure on 1: a loose sealing part closes 3, and air goes 1 → 2 to the cylinder.',
          'Pressure on 1 disappears: the air from the cylinder pushes the sealing part over, closes 1 and rushes out 2 → 3.',
        ],
        after: ['It needs no signal of its own. It reacts to the pressure on 1.'],
      },
      {
        heading: 'Which end of the cylinder?',
        paragraphs: [
          'It speeds up the movement where its end is **emptied**. At the rod end (B) it makes the outward stroke faster, for example for punching or ejecting. On a single-acting cylinder it makes the spring return faster.',
        ],
      },
      {
        heading: 'Show port numbers',
        paragraphs: ['Turns the figures 1, 2 and 3 on or off. Only the drawing changes.'],
      },
    ],
    mistakes: [
      [
        'Combined with exhaust throttling',
        'The air leaves through port 3 and never reaches the throttle, so the speed control stops working for that direction.',
      ],
      [
        'No difference',
        'It is placed at the directional valve instead of at the cylinder, or at the wrong end.',
      ],
    ],
    related: ['oneway', 'cylindersingle', 'cylinderdouble'],
  },
  {
    id: 'flowmeter',
    title: 'Flow meter',
    category: FLOW,
    types: ['flowMeter'],
    keywords: ['consumption', 'l/min', 'litres', 'measure'],
    symbol: { type: 'flowMeter' },
    intro: [
      'Shows how much air passes through a line: right now, and in total since the start of the simulation.',
    ],
    ports: [
      ['IN (bottom)', 'Air entering here is counted as positive'],
      ['OUT (top)', 'Air coming back this way is shown as negative'],
    ],
    sections: [
      {
        heading: 'The two figures',
        list: [
          '**l/min**: the flow at this moment. Tells which component has to pass how much.',
          '**litres**: the total since the start. Run one cycle and read off what it costs in air.',
        ],
        after: [
          'Both count air at atmospheric pressure, as is usual. The meter needs Flow simulation; in Logic mode it only passes the air on.',
        ],
      },
      {
        heading: 'Things to try',
        list: [
          'Put it just after the source and compare the air for one cycle at 6 and at 4 bar.',
          'Compare the total for a single-acting and a double-acting cylinder of the same size.',
          'Use Diagrams in the toolbar to see the flow drawn over time.',
        ],
      },
    ],
    related: ['flowbasics', 'source', 'reducer'],
  },
];
