import { renderTable } from './componentGuide';
import { createFloatingWindow, el } from './floatingWindow';

interface TipSection {
  heading: string;
  tips: string[];
}

// Everything a hint or comment elsewhere in the UI already says, gathered into one place - plus
// the keyboard/mouse interactions (viewport.ts's pan/zoom, interaction/keyboard.ts's shortcuts,
// componentContextMenu.ts's right-click menu) that aren't shown anywhere in the app itself.
const TIP_SECTIONS: TipSection[] = [
  {
    heading: 'The toolbar',
    tips: [
      'The toolbar across the top is grouped: the project (name, save, load, export), the ' +
        'simulation (play/stop, pause, step, undo, redo), the view (zoom out/in, fit to window, ' +
        'zoom to selection) and arranging the selection (rotate, flip).',
      'Fit to window frames the whole drawing - the components plus the page frame, when one is ' +
        'switched on.',
      'Zoom to selection frames just what you have selected. The percentage between the two ' +
        'magnifiers is a button too: it resets the zoom to 100%.',
      'The grid button toggles the grid and snap-to-grid together, and stays lit while they ' +
        'are on. It is a personal preference, remembered across projects rather than saved ' +
        'into one.',
      'Rotate and flip apply to everything currently selected. Flip is offered for cylinders ' +
        'only - mirroring any other symbol would print its port labels backwards.',
    ],
  },
  {
    heading: 'Canvas navigation',
    tips: [
      'Scroll to zoom in/out.',
      'Middle-click drag, or Alt + drag with either outer button, to pan.',
      'Drag with the left button on empty canvas to rubber-band select; hold Shift to add to ' +
        'the current selection rather than replace it.',
      'Right-click empty canvas → Zoom to fit, the same as the toolbar button.',
      'Right-click empty canvas → Paste, to drop a copy exactly where you clicked.',
    ],
  },
  {
    heading: 'Placing & editing',
    tips: [
      'Drag a component from the sidebar onto the canvas, or click it to add at the view center. ' +
        'Placing is an edit, so the library greys out while the simulation is running - stop it ' +
        'first.',
      'Drag a check valve, throttle valve, one-way flow control valve, quick exhaust valve, ' +
        'pressure reducing valve or 3/2 valve onto an existing wire (it highlights green when ' +
        'close enough) to splice it in, instead of dropping it unconnected on top. A 3/2 valve ' +
        'turns to put port 1 toward the supply and port 2 toward the consumer.',
      'R turns the selected components a quarter clockwise, Shift+R counter-clockwise. It ' +
        'works while dragging too - a component coming out of the library or one already on the ' +
        'canvas - and so does a right-click with the left button still held. A valve dropped ' +
        'onto a wire goes in the way you turned it (along the wire), so a 3/2 valve can be ' +
        'turned to choose which side is the supply. Escape cancels a drag from the library.',
      'The ▾ beside Open lists your five most recent files and the examples - ready-made ' +
        'circuits to start from, each in a new tab, like a loaded file.',
      'Settings → Toolbar chooses icons with their names below, or icons only.',
      'Cutaway (toolbar, View) shows the parts in section - pistons, springs, spools, balls ' +
        'and needles moving, the chambers shaded by their pressure (amber while exhausting), ' +
        'and each roller valve drawn under the cylinder rod where it sits, pressed as the rod ' +
        'runs over it. The electrical parts and the PLC keep their symbols.',
      'Diagrams (toolbar) plots what each run recorded - cylinder positions, speeds, pressures ' +
        'and forces, the air used, valves switching, sensors, relays and solenoids - between any ' +
        'two events, and works out figures such as the air a cycle uses.',
      'Tabs above the canvas hold several circuits at once, each with its own undo history. ' +
        'Click + (or the New circuit button) for a new one, double-click a tab to rename it, ' +
        'middle-click or × to close it, right-click for more. They are kept in the browser, so ' +
        'they are back after a reload. Settings (the gear) can list them in the inspector ' +
        'instead.',
      'The lightbulb in the toolbar turns tips on: the canvas shortcuts and short ' +
        'explanations in the inspector. Drag the inner edge of the library or the inspector to ' +
        'make it wider or narrower (double-click the edge for the default width).',
      'The component guide explains every component: how it works, its ports, what its settings ' +
        'change and what usually goes wrong. Switch to In depth for study material with background, ' +
        'examples and questions. Open it with the "i" beside Component Library, by ' +
        'right-clicking a component there or on the canvas, or with About in the inspector. The ' +
        'window can be moved and resized, and the canvas works while it is open.',
      'On a valve’s page in the component guide you can set up the valve and read about exactly ' +
        'that one. Opened from a valve on the canvas (About), the set-up is linked to it: Apply ' +
        'changes the valve, and closing the guide asks if you haven’t. PDF saves the page as it ' +
        'is shown.',
      'For a bill of materials, fill in the manufacturer and order code under Part in the ' +
        'inspector - or click a hose for its size and length. Bill of materials… under Project ' +
        'info opens the whole list for editing, and Show bill of materials draws it on the page ' +
        'frame above the title block: drag the table to move it, and its sides or the ' +
        'lines between its columns to change widths (double-click a line to fit the text), and ' +
        'right-click it to put it back. Show balloons puts the list’s numbers in the ' +
        'diagram: choose in the list which parts have one, drag a balloon to move it, ' +
        'right-click it to hide it. They show only together with the table. Export in the list saves it as PDF or CSV, or copies it for a spreadsheet.',
      'Parts lists… in the bill of materials imports your own lists of articles from CSV files, ' +
        'such as an export from a manufacturer’s shop or your stock system. Choose an article ' +
        'there for the part selected in the diagram. The lists stay on your computer.',
      'Right-click a component for Rotate, Copy, and Delete.',
      'Right-click a port to add a pressure source to it, or an exhaust or silencer on an ' +
        'exhaust port (right-click the symbol itself to change it again).',
      'Arrow keys nudge the selected component; hold Shift to move a full grid step further.',
      'Delete or Backspace removes the current selection.',
      'Ctrl+C / Ctrl+V copies and pastes the selection.',
      'Ctrl+Z undoes, Ctrl+R redoes.',
      'Let a new wire go on an existing one to join it there: a junction dot is put on that ' +
        'wire, which stays one wire, and the dot keeps to it when things move. Where wires ' +
        'cross without being joined, the horizontal one jumps over the other - "Line jumps at ' +
        'crossings" under Project info turns that off.',
      'Escape cancels a wire you’re in the middle of drawing, or clears the current selection ' +
        'if nothing is being drawn.',
    ],
  },
  {
    heading: 'Valves & flow control',
    tips: [
      'Every 3/2 valve - push button, limit switch, air-piloted and time delay - can be ' +
        'switched between normally closed and normally open in the inspector. The two cells ' +
        'trade places, so at rest it either blocks the supply or passes 1 → 2; the actuator ' +
        'itself still works the same way round.',
      'A 3/2 valve can be converted between push button, limit switch and air-piloted ' +
        'actuation from the inspector’s Control mode dropdown. Wires on ports the new variant ' +
        'also has carry over; ' +
        'a wire on a port it doesn’t have is dropped.',
      'Any 5/2 or 5/3 valve shows its actuation in the inspector as a picture of the valve with a ' +
        'dropdown under each end: air pilot, solenoid, push button or roller (and a spring on ' +
        'the right for spring return). The Pilot choice makes any actuated end ' +
        'shift the valve only with pilot air: from port 1 (internal pilot) or from its own port ' +
        'X (external pilot). A 5/2 valve without a spring starts in the position chosen under ' +
        '"Starts in". Choose 5/3 for a spring-centred valve and pick its centre: closed (all ' +
        'blocked), exhausted (4→5, 2→3) or pressurized (1→4, 1→2).',
      'Exhaust ports come as a plain exhaust (the open triangle) - the inspector can make it a ' +
        'silencer, or an open port to wire.',
      'Lines that only carry a signal to a valve’s control port (10, 12, 14, X), directly or ' +
        'through AND/OR valves and the like, are drawn dashed, as in ISO 1219. ' +
        'Right-click a line to make it solid, or any other line dashed.',
      'The pressure reducing valve caps everything downstream of it at its set pressure: port ' +
        'and wire readouts show the reduced figure, and a cylinder behind one develops ' +
        'proportionally less force. It only reduces - set it at or above supply and the line ' +
        'stays at supply pressure.',
    ],
  },
  {
    heading: 'Electro-pneumatics',
    tips: [
      'The Electrical group holds a +24 V and a 0 V supply, contacts, a push button, coils and ' +
        'a lamp. Electrical terminals (dark blue) only connect to other electrical terminals.',
      'A coil publishes its name (e.g. Y1, K1) while energized. A solenoid valve with the same ' +
        'name shifts, and a contact whose "Signal" is that name (a relay contact) closes.',
      'Each solenoid valve you place takes the next free Y name, so two valves never start out ' +
        'sharing a coil. If you rename one onto another the labels turn red - allowed, since a ' +
        'real circuit may drive several valves off one output, but usually a slip.',
      'Set a contact’s Signal to a cylinder sensor label (e.g. A1) to use it as a position sensor.',
      'The PLC has inputs I0.0-I0.3 (true while wired to +24 V), outputs Q0.0-Q0.3 (drive their ' +
        'terminal to +24 V when true) and L+/M supply terminals. Double-click the PLC to write ' +
        'its logic as a function block diagram: place signal, AND/OR/XOR/NOT, timer/counter/' +
        'latch and coil blocks, then drag from a block’s output dot to another’s input ' +
        'dot to wire them.',
      'The inspector’s "Program" field is a read-only preview of the diagram’s ' +
        'generated logic (e.g. "Q0.0 = (I0.0 | Q0.0) & !I0.1" for a start/stop self-hold) - edit ' +
        'it by double-clicking the PLC, not by typing there.',
      'Wires that are connected to +24 V during a run turn amber. Hold the mouse on an ' +
        'electric push button to press it (Ctrl+click latches).',
    ],
  },
  {
    heading: 'Project info & the page frame',
    tips: [
      'The project name sits in the toolbar. Date, author, checked by and company live in the ' +
        'inspector’s "Project info" section (visible with nothing selected), and all of them ' +
        'appear on the sheet’s title block.',
      'The page frame (None/A4/A3) draws a sheet outline with that title block, centered on the ' +
        'current diagram when picked - a visual guide only, not a hard boundary.',
      'Beside the title block there is room for a logo: double-click it to choose your own, which new ' +
        'projects then start with, or ' +
        'switch off Show logo under Project info to have none. Revisions… under Project info keeps the drawing’s ' +
        'revisions; their table is in the sheet’s top right corner, and can be dragged elsewhere ' +
        'and made wider by its sides. The title block shows the latest.',
    ],
  },
  {
    heading: 'Exporting',
    tips: [
      'Export (the toolbar’s download icon) opens a dialog with a live preview and a choice of ' +
        'what to crop to: Everything, the page frame, or whatever’s currently in view.',
      'To export just part of a diagram, pan/zoom to that region first, then pick "Current view".',
      'Export as DXF makes a drawing for CAD programs, in mm: at 100 % the page frame is the real ' +
        'size of its sheet. Working lines, control lines, symbols, text and the frame are on ' +
        'layers of their own. Pictures are left out.',
    ],
  },
];

/** The keys and mouse moves, as [what to press, what it does]. */
const SHORTCUTS: Array<[heading: string, rows: Array<[string, string]>]> = [
  [
    'Editing',
    [
      ['R', 'Turn a quarter clockwise, also while dragging'],
      ['Shift + R', 'Turn a quarter counter-clockwise'],
      ['Arrow keys', 'Nudge the selection'],
      ['Shift + arrow keys', 'Nudge a full grid step'],
      ['Delete or Backspace', 'Remove the selection'],
      ['Ctrl + C, Ctrl + V', 'Copy and paste'],
      ['Ctrl + Z', 'Undo'],
      ['Ctrl + R', 'Redo'],
      ['Escape', 'Cancel the wire being drawn, or clear the selection'],
    ],
  ],
  [
    'Files',
    [
      ['Ctrl + S', 'Save'],
      ['Ctrl + Shift + S', 'Save as'],
      ['Ctrl + O', 'Open'],
    ],
  ],
  [
    'Mouse',
    [
      ['Scroll', 'Zoom'],
      ['Middle-drag, or Alt + drag', 'Pan'],
      ['Drag on empty canvas', 'Select what is inside; hold Shift to add to the selection'],
      ['Right-click', 'Menu for a component, port, line or the canvas'],
      ['Hold on a button during a run', 'Press it; Ctrl + click keeps it pressed'],
    ],
  ],
];
const SHORTCUTS_TITLE = 'Keyboard and mouse';

let open: { focus(): void } | null = null;

/** Opens the tips and shortcuts in a window beside the canvas, or brings back the one open. */
export function openTipsDialog(): void {
  if (open) {
    open.focus();
    return;
  }
  let current = SHORTCUTS_TITLE;

  const search = el('input', 'libFilter');
  search.type = 'search';
  search.placeholder = 'Search the tips…';
  search.setAttribute('aria-label', 'Search the tips');
  const list = el('div', 'guideListItems');
  const nav = el('nav', 'guideList', search, list);
  nav.setAttribute('aria-label', 'Subjects');
  const page = el('article', 'guidePage guideTips');
  page.tabIndex = 0;

  const { win } = createFloatingWindow({
    title: 'Tips & shortcuts',
    storageKey: 'pneugineer.tipsWindow',
    width: 820,
    height: 600,
    onClosed: () => {
      open = null;
    },
  });
  win.append(el('div', 'guideBody', nav, page));

  function shortcuts(matches: (text: string) => boolean): HTMLElement[] {
    return SHORTCUTS.flatMap(([heading, rows]) => {
      const found = rows.filter((r) => matches(r.join(' ')));
      if (found.length === 0) return [];
      return [el('section', '', el('h3', '', heading), renderTable(['Press', 'To'], found))];
    });
  }
  function tips(section: TipSection, matches: (text: string) => boolean): HTMLElement | null {
    const found = section.tips.filter(matches);
    if (found.length === 0) return null;
    return el('ul', 'tipsList', ...found.map((tip) => el('li', '', tip)));
  }

  /** The chosen subject - or, while searching, every tip with all the words in it. */
  function render(): void {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const all = (): boolean => true;
    const parts: HTMLElement[] = [];
    if (words.length > 0) {
      const matches = (text: string): boolean => {
        const plain = text.toLowerCase();
        // "ctrl+z" is found however it is spaced.
        const tight = plain.replaceAll(' + ', '+');
        return words.every((w) => plain.includes(w) || tight.includes(w));
      };
      const keys = shortcuts(matches);
      if (keys.length > 0) parts.push(el('h2', '', SHORTCUTS_TITLE), ...keys);
      for (const section of TIP_SECTIONS) {
        const found = tips(section, matches);
        if (found) parts.push(el('h2', '', section.heading), found);
      }
      if (parts.length === 0) parts.push(el('p', '', 'Nothing found.'));
    } else {
      parts.push(el('h2', '', current));
      const section = TIP_SECTIONS.find((s) => s.heading === current);
      const found = section ? tips(section, all) : null;
      parts.push(...(found ? [found] : shortcuts(all)));
    }
    page.replaceChildren(...parts);
    page.scrollTop = 0;

    list.replaceChildren(
      ...[SHORTCUTS_TITLE, ...TIP_SECTIONS.map((s) => s.heading)].map((heading) => {
        const btn = el('button', 'guideListItem', heading);
        btn.type = 'button';
        if (words.length === 0 && heading === current) btn.setAttribute('aria-current', 'page');
        btn.addEventListener('click', () => {
          current = heading;
          search.value = '';
          render();
          page.focus();
        });
        return btn;
      }),
    );
  }

  search.addEventListener('input', render);
  render();
  open = { focus: () => page.focus() };
  open.focus();
}
