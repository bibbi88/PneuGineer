import type { GuideEntry } from './types';

const BASICS = 'Basics';

/** Pages about reading a circuit, rather than about one component. */
export const BASICS_ENTRIES: GuideEntry[] = [
  {
    id: 'symbols',
    title: 'Reading valve symbols',
    category: BASICS,
    types: [],
    keywords: ['ISO 1219', 'port numbers', 'boxes', 'arrows', 'NC', 'NO', 'normal position'],
    intro: [
      'A valve symbol shows **what the valve does**, not what it looks like. It is drawn as a row of boxes, one for each position the valve can be in. PneuGineer follows ISO 1219, the standard used in most pneumatic diagrams.',
    ],
    sections: [
      {
        heading: 'The name: 3/2, 5/2, 5/3',
        paragraphs: [
          'The first figure is the number of **ports**, the second the number of **positions**. A 5/2 valve has five ports and two positions. Pilot ports, which only carry signals, are not counted.',
        ],
      },
      {
        heading: 'Inside the boxes',
        list: [
          'An **arrow** is an open way through the valve, and points the way the air normally goes.',
          'A **T** is a blocked port: no air passes.',
          'The lines and port numbers are drawn at **one** box only, the position the valve is in. When the valve switches, imagine the boxes sliding sideways while the port numbers stay where they are. PneuGineer moves them just like that.',
        ],
      },
      {
        heading: 'What is drawn on the ends',
        paragraphs: [
          'The symbol on each end shows what pushes the valve from that side. When it acts, the box **next to it** becomes the active one.',
        ],
        variants: [
          {
            title: 'Spring',
            text: 'The zigzag, here on the right. It returns the valve when nothing else pushes.',
            symbol: { type: 'airValve32' },
          },
          {
            title: 'Air pilot',
            text: 'An open triangle: air pressure pushes. A filled triangle would mean hydraulics.',
            symbol: { type: 'valve52' },
          },
          {
            title: 'Push button',
            text: 'Operated by hand.',
            symbol: { type: 'pushButton32' },
          },
          {
            title: 'Roller',
            text: 'Operated mechanically, by a machine part running over it.',
            symbol: { type: 'limitValve32' },
          },
          {
            title: 'Solenoid',
            text: 'A box with one slanted line: an electric coil.',
            symbol: {
              type: 'valve52Cfg',
              state: { left: 'solenoid', right: 'spring', key14: 'Y1' },
            },
          },
        ],
      },
      {
        heading: 'Port numbers',
        table: {
          head: ['Port', 'Meaning'],
          rows: [
            ['1', 'Supply air'],
            ['2, 4', 'Working ports: the air the valve delivers'],
            ['3, 5', 'Exhaust ports'],
            ['12', 'Pilot port: a signal here connects 1 to 2'],
            ['14', 'Pilot port: a signal here connects 1 to 4'],
            ['10', 'Pilot port: a signal here closes the supply'],
          ],
        },
        after: [
          'The pilot ports are easy to remember: read 14 as "one to four" and 12 as "one to two".',
        ],
      },
      {
        heading: 'Lines',
        list: [
          '**Solid** lines carry working air: supply, and air to a cylinder.',
          '**Dashed** lines carry signals that only switch valves. PneuGineer dashes lines to pilot ports by itself.',
          'A **dot** is a joint. Lines crossing without a dot are not connected.',
          'A **dash-dot frame** holds parts that are built together as one unit.',
        ],
      },
      {
        heading: 'Drawn at rest',
        paragraphs: [
          'A diagram shows the circuit before it starts, with nobody pressing anything. A spring-return valve is therefore drawn with its spring in charge, unless a cylinder is already standing on its roller.',
        ],
      },
    ],
    related: ['valve32button', 'valve52', 'flowbasics'],
  },
  {
    id: 'flowbasics',
    title: 'Pressure, force and flow',
    category: BASICS,
    types: [],
    keywords: ['bar', 'newton', 'C', 'b', 'ISO 6358', 'Nl/min', 'speed', 'air consumption'],
    intro: [
      'Two things are easy to mix up: **pressure decides the force, flow decides the speed**. A cylinder that is too weak needs more pressure or a larger bore. A cylinder that is too slow needs more flow.',
    ],
    sections: [
      {
        heading: 'Pressure and force',
        paragraphs: [
          'Force is pressure times piston area: **F = p · A**. At 1 bar, each square centimetre of piston gives 10 N.',
          'Example: a 32 mm piston has an area of 8.04 cm². At 6 bar it pushes with about 480 N. On the rod side a 12 mm rod takes up part of the area, so the same cylinder pulls with about 415 N.',
        ],
      },
      {
        heading: 'Flow and speed',
        paragraphs: [
          'A cylinder moves as fast as air can fill one chamber **and** leave the other. The narrowest place on the way sets the pace, which is why a small valve or a throttle slows down the movement without making the cylinder weaker once it has stopped.',
          'Air is compressible. Pressure takes time to build up, and a cylinder can hesitate, spring or jerk when the load changes.',
        ],
      },
      {
        heading: 'Flow rating: C and b',
        paragraphs: [
          'The inspector gives most pneumatic components a flow rating, described as in ISO 6358:',
        ],
        list: [
          '**C, sonic conductance** (dm³/s·bar): how much air can pass. Twice the C gives twice the flow.',
          '**b, critical pressure ratio**: when the pressure after the component falls below this share of the pressure before it (both counted from vacuum), the flow is **choked**. Lowering the pressure further gives no more flow.',
          '**Standard flow** (Nl/min) is what data sheets often give instead: the flow with 6 bar before and 5 bar after the component. Choose which one to enter under "Flow rating given as".',
        ],
      },
      {
        heading: 'Typical values are slowed down here',
        paragraphs: [
          'If you leave the rating empty, PneuGineer uses a typical value scaled down to about a quarter. A real small cylinder can finish its stroke in a fraction of a second, too fast to follow on screen. Values you enter yourself are used exactly as entered.',
        ],
      },
      {
        heading: 'Air consumption',
        paragraphs: [
          'Air is measured in **normal litres** (Nl): the volume it has at atmospheric pressure. A chamber filled to 6 bar holds about seven times its own volume. A 32 × 100 mm cylinder uses about 1 Nl for one stroke out and back, plus what fills the tubing.',
        ],
      },
      {
        heading: 'What the simulation leaves out',
        list: [
          'The supply never runs short: it holds 6 bar whatever is drawn from it.',
          'Valves switch at once. Real valves take some milliseconds.',
          'There is no leakage, temperature or moisture.',
        ],
      },
    ],
    related: ['cylinderdouble', 'throttle', 'oneway'],
  },
];
