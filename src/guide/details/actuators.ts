import type { GuideDetails, GuideDetailSection } from '../types';

const REAL_CYLINDERS: GuideDetailSection = {
  heading: 'Details on real cylinders',
  list: [
    '**Cushioning**: near the end of the stroke the last air has to pass a small adjustable screw, which brakes the piston softly. Rubber bumpers do the same on small cylinders. PneuGineer does not simulate cushioning; the piston stops at the end.',
    '**Magnetic piston**: a ring magnet lets sensors on the outside of the tube detect the piston.',
    '**Piston rod seal and wiper**: the places where wear and leakage usually show first.',
    '**Buckling**: a long thin rod that pushes can bend. Long strokes need a thicker rod than the force alone would suggest.',
    '**Side load**: the rod bearing is not a guide. A load that pulls sideways needs separate guides or a guided cylinder.',
  ],
};

export const ACTUATOR_DETAILS: Record<string, GuideDetails> = {
  source: {
    sections: [
      {
        heading: 'From compressor to machine',
        list: [
          '**Compressor**: presses atmospheric air together. The air gets hot.',
          '**Aftercooler and dryer**: cool the air so that the water in it falls out before it reaches the machines.',
          '**Tank**: evens out the consumption, so that the compressor does not have to follow each cylinder stroke.',
          '**Pipes**: often a ring, so that air can reach each machine from two directions.',
          '**Air service unit** at the machine: shut-off valve, filter, pressure regulator and sometimes a lubricator.',
        ],
      },
      {
        heading: 'The symbol',
        paragraphs: [
          'The open triangle means compressed air. A filled triangle is used for hydraulic oil. When a diagram shows a circle with a triangle inside, it means a compressor; the plain triangle is just the connection to the air network.',
        ],
      },
      {
        heading: 'Why water is a problem',
        paragraphs: [
          'Air always contains water vapour. Compressed to 7 bar absolute, the same water has to fit in a seventh of the volume, and much of it turns to liquid when the air cools. Water washes away grease, causes rust and can freeze where the air expands, for example in silencers. Air quality is stated in classes according to ISO 8573-1, one figure each for particles, water and oil.',
        ],
      },
      {
        heading: 'Why 6 bar?',
        paragraphs: [
          'It is a compromise. Higher pressure gives more force from the same cylinder but costs more to produce and increases leakage. As a rule of thumb, each extra bar costs the compressor about 6 to 8 % more energy.',
        ],
      },
      {
        heading: 'Safety with compressed air',
        list: [
          'Shut off and **vent** before working on a circuit. A cylinder can hold pressure and move long after the supply is closed.',
          'A loose hose under pressure whips. Push the tube fully into the fitting and pull to check.',
          'Never aim compressed air at skin or clothes.',
          'When pressure is turned on, cylinders may move at once. Soft-start valves let it rise slowly.',
        ],
      },
    ],
    questions: [
      [
        'Which parts does an air service unit usually have?',
        'Shut-off valve, filter and pressure regulator, sometimes a lubricator.',
      ],
      [
        'Why is it not enough to close the supply before repair work?',
        'Air is still shut in between valves and in cylinders. It must be vented too.',
      ],
      [
        'In the simulation the pressure never drops. How is that in reality?',
        'When much air is drawn at once, the pressure falls in pipes and tubing, and everything becomes slower and weaker.',
      ],
    ],
  },
  cylinderdouble: {
    sections: [
      {
        heading: 'Force on both sides',
        follows: 'How it works',
        paragraphs: [
          'Out: **F = p · π · D² / 4**. In: **F = p · π · (D² − d²) / 4**, where D is the bore and d the rod. With p in N/mm² (1 bar = 0.1) and lengths in mm, the force comes out in newtons.',
        ],
        table: {
          head: ['Bore / rod', 'Out at 6 bar', 'In at 6 bar'],
          rows: [
            ['20 / 8 mm', '188 N', '158 N'],
            ['25 / 10 mm', '295 N', '247 N'],
            ['32 / 12 mm', '483 N', '415 N'],
            ['40 / 16 mm', '754 N', '633 N'],
            ['50 / 20 mm', '1178 N', '990 N'],
            ['63 / 20 mm', '1870 N', '1682 N'],
            ['80 / 25 mm', '3016 N', '2721 N'],
            ['100 / 25 mm', '4712 N', '4418 N'],
          ],
        },
        after: [
          'These are theoretical values. Twice the bore gives **four times** the force, since the area grows with the square.',
        ],
      },
      {
        heading: 'Choosing the size: an example',
        follows: 'How it works',
        paragraphs: ['A load of 20 kg is to be lifted straight up at 6 bar.'],
        list: [
          'Weight: 20 · 9.81 = 196 N.',
          'A cylinder should not work at its limit: friction and exhaust pressure take their share, and something must be left for acceleration. A load of about half the theoretical force is a common starting point.',
          'Force needed: 196 / 0.5 = 392 N.',
          'Area: 392 / 0.6 = 654 mm², which means a bore of at least 28.9 mm.',
          'Nearest standard size above: **32 mm**, with 483 N.',
        ],
        after: [
          'Try it: set the load force to 196 N and compare how a 25 mm and a 32 mm cylinder move.',
        ],
      },
      {
        heading: 'What happens during a stroke',
        follows: 'How it works',
        list: [
          'The valve switches. The cap side starts to fill, the rod side to empty. Nothing moves yet.',
          'When the difference in force overcomes the load and the static friction, the piston breaks loose.',
          'The piston speeds up until as much air goes in as the movement needs. The pressures settle at values **in between**, not at 6 and 0 bar.',
          'At the end position the piston stops. Only now does the cap side rise to full pressure and the rod side fall to zero, and the cylinder has its full force.',
        ],
        after: [
          'Open Diagrams during Flow simulation and look for these four phases in the pressure curves.',
        ],
      },
      {
        heading: 'Why meter-out moves evenly',
        follows: 'Controlling the speed',
        paragraphs: [
          'With the exhaust throttled, the cap side quickly reaches full pressure and the rod side is held under pressure by the throttle. The piston is clamped between two stiff air springs, and the speed is decided by how fast air can leave.',
          'With the supply throttled, the rod side is empty. As the piston moves, the volume behind it grows faster than it is filled, the pressure falls, the piston stops, pressure builds up and it jumps on. This is called **stick-slip**.',
          'Note that meter-out can give more than the supply pressure on the rod side, because that area is smaller. For a 32/12 cylinder without load about 6 · 8.04 / 6.91 = 7 bar.',
        ],
      },
      {
        heading: 'Which valve goes with it?',
        table: {
          head: ['Valve', 'What the cylinder does without a signal'],
          rows: [
            ['5/2 with spring', 'Returns to its position of rest'],
            ['5/2 bistable', 'Completes the movement and stays'],
            ['5/3 closed centre', 'Stops where it is, a little springy'],
            ['5/3 exhausted centre', 'Is free to be moved by hand'],
            ['5/3 pressurized centre', 'Moves out slowly with a small force'],
            [
              'Two 3/2 valves',
              'Same possibilities as a 5/3 valve, depending on which are actuated',
            ],
          ],
        },
      },
      REAL_CYLINDERS,
    ],
    questions: [
      [
        'Why is the cylinder weaker on its way in?',
        'The rod takes up part of the piston area on that side.',
      ],
      [
        'What bore is needed for 600 N at 6 bar, if the load may be at most half the theoretical force?',
        '1200 N theoretically, 2000 mm², which gives at least 50.5 mm. The next standard size is 63 mm.',
      ],
      [
        'The exhaust side has pressure during the movement. Is that a fault?',
        'No. The air has to be pushed out through valve and throttle, and that takes pressure.',
      ],
      [
        'When does a cylinder have its full force?',
        'When it has stopped and the pressures have settled: full on one side, zero on the other.',
      ],
    ],
  },
  cylindersingle: {
    sections: [
      {
        heading: 'Force with a spring',
        follows: 'Push or pull',
        paragraphs: [
          'The spring always works against the air: **F = p · A − spring force**. The spring force grows as the spring is compressed, so the cylinder is weakest at the end of its working stroke.',
        ],
        list: [
          'A 32 mm push cylinder at 6 bar: the air gives 483 N.',
          'At the start the spring takes about 6 %, or 29 N. Left: about 454 N.',
          'Fully out it takes about 14 %, or 68 N. Left: about 415 N.',
          'On the way back only the spring acts: 68 N at first, falling to 29 N, minus friction.',
        ],
      },
      {
        heading: 'Push or pull: choose by what happens without air',
        follows: 'Push or pull',
        paragraphs: [
          'Ask what the machine should do when the air disappears. A clamp that must **keep holding** uses the spring to clamp and the air to release. A stop that must **get out of the way** does the opposite. The spring decides the safe position, the air does the temporary work.',
        ],
      },
      {
        heading: 'Which valve?',
        table: {
          head: ['Valve', 'Behaviour'],
          rows: [
            ['3/2 normally closed', 'The air goes in when the valve is actuated'],
            [
              '3/2 normally open',
              'The cylinder is pressurized at rest and lets go when the valve is actuated',
            ],
            ['5/2 with port 2 plugged', 'Works as a 3/2. Useful when only 5/2 valves are at hand'],
          ],
        },
      },
      {
        heading: 'Controlling the speed',
        paragraphs: [
          'Going out, only **meter-in** is possible: the other chamber is open and has no air to throttle. Coming back, the exhaust air through A can be throttled, but the spring is weak, so the movement quickly becomes very slow.',
        ],
      },
      {
        heading: 'Typical uses',
        list: [
          'Clamping workpieces',
          'Ejecting and sorting',
          'Stops on a conveyor',
          'Locking and indexing pins',
        ],
      },
      REAL_CYLINDERS,
    ],
    questions: [
      [
        'Which valve is the simplest for a single-acting cylinder?',
        'A 3/2 valve: it both fills and vents the single port.',
      ],
      [
        'A clamp must hold the part if the air fails. Push or pull?',
        'The one where the spring clamps. Which that is depends on whether the clamp closes as the rod goes out (pull) or in (push).',
      ],
      [
        'Why does it have less force at the end of the stroke?',
        'The spring is compressed further and pushes back harder.',
      ],
    ],
  },
};
