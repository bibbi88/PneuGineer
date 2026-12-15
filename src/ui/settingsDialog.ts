/**
 * Settings: how the app looks and behaves for this viewer (app/settings.ts) - kept in this
 * browser, not in the project. Opened from the toolbar's gear button.
 */
import { getSettings, updateSettings, type Settings } from '../app/settings';
import { desktopBridge } from '../app/desktopBridge';
import {
  checkForUpdatesNow,
  getUpdateStatus,
  onUpdateStatus,
  updatesSupported,
} from '../app/updates';

/** The update check's state, in words. */
function describeUpdateStatus(): string {
  const s = getUpdateStatus();
  if (!s) return '';
  switch (s.state) {
    case 'checking':
      return 'Checking…';
    case 'none':
      return 'PneuGineer is up to date.';
    case 'downloading':
      return `Downloading${s.version ? ` version ${s.version}` : ''}… ${s.percent ?? 0}%`;
    case 'ready':
      return `Version ${s.version ?? ''} is ready - it's installed when PneuGineer restarts.`;
    case 'error':
      return `Couldn't check for updates (${s.message ?? 'no connection'}).`;
  }
}

function checkboxOption(
  label: string,
  hint: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
): HTMLElement {
  const row = document.createElement('label');
  row.className = 'settingsOption';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = checked;
  box.addEventListener('change', () => onChange(box.checked));
  const text = document.createElement('span');
  const title = document.createElement('b');
  title.textContent = label;
  const small = document.createElement('small');
  small.textContent = hint;
  text.append(title, small);
  row.append(box, text);
  return row;
}

export function openSettingsDialog(): void {
  const backdrop = document.createElement('div');
  backdrop.className = 'modalBackdrop';
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  const dialog = document.createElement('div');
  dialog.className = 'exportDialog settingsDialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Settings');
  backdrop.appendChild(dialog);

  const header = document.createElement('div');
  header.className = 'exportDialogHeader';
  const title = document.createElement('h2');
  title.textContent = 'Settings';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'exportDialogClose';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.addEventListener('click', () => close());
  header.append(title, closeBtn);
  dialog.appendChild(header);

  const settings = getSettings();

  const toolbarHeading = document.createElement('div');
  toolbarHeading.className = 'inspectorSectionHeading';
  toolbarHeading.textContent = 'Toolbar';
  dialog.appendChild(toolbarHeading);
  const styleRow = document.createElement('label');
  styleRow.className = 'inspectorRow';
  const styleLabel = document.createElement('span');
  styleLabel.textContent = 'Buttons';
  const style = document.createElement('select');
  const styles: Array<{ value: Settings['toolbarStyle']; label: string }> = [
    { value: 'text', label: 'Icons with text below' },
    { value: 'icons', label: 'Icons only' },
  ];
  for (const st of styles) {
    const option = document.createElement('option');
    option.value = st.value;
    option.textContent = st.label;
    style.appendChild(option);
  }
  style.value = settings.toolbarStyle;
  style.addEventListener('change', () =>
    updateSettings({ toolbarStyle: style.value as Settings['toolbarStyle'] }),
  );
  styleRow.append(styleLabel, style);
  dialog.appendChild(styleRow);

  // Light or dark - PneuGineer Lab follows the same theme.
  const themeRow = document.createElement('label');
  themeRow.className = 'inspectorRow';
  const themeLabel = document.createElement('span');
  themeLabel.textContent = 'Theme';
  const theme = document.createElement('select');
  theme.append(new Option('Light', 'light'), new Option('Dark', 'dark'));
  theme.value = settings.theme;
  theme.addEventListener('change', () =>
    updateSettings({ theme: theme.value as Settings['theme'] }),
  );
  themeRow.append(themeLabel, theme);
  dialog.appendChild(themeRow);

  const simHeading = document.createElement('div');
  simHeading.className = 'inspectorSectionHeading';
  simHeading.textContent = 'Simulation';
  dialog.appendChild(simHeading);
  const modelRow = document.createElement('label');
  modelRow.className = 'inspectorRow';
  const modelLabel = document.createElement('span');
  modelLabel.textContent = 'Model';
  const model = document.createElement('select');
  const models: Array<{ value: Settings['simulationModel']; label: string }> = [
    { value: 'flow', label: 'Flow - pressures, throttles and loads' },
    { value: 'logic', label: 'Logic - a line has air or not (older)' },
  ];
  for (const m of models) model.appendChild(new Option(m.label, m.value));
  model.value = settings.simulationModel;
  model.addEventListener('change', () =>
    updateSettings({ simulationModel: model.value as Settings['simulationModel'] }),
  );
  modelRow.append(modelLabel, model);
  dialog.appendChild(modelRow);
  const modelHint = document.createElement('p');
  modelHint.className = 'inspectorHint';
  modelHint.textContent =
    'Flow: pressures build up and fall, and throttles and loads set the speed. Logic is the ' +
    'older, simpler model and may be removed in a later version. Changing it stops a running ' +
    'simulation.';
  dialog.appendChild(modelHint);

  const heading = document.createElement('div');
  heading.className = 'inspectorSectionHeading';
  heading.textContent = 'Documents';
  dialog.appendChild(heading);

  const placeRow = document.createElement('label');
  placeRow.className = 'inspectorRow';
  const placeLabel = document.createElement('span');
  placeLabel.textContent = 'Open documents';
  const place = document.createElement('select');
  const places: Array<{ value: Settings['docsPlace']; label: string }> = [
    { value: 'tabs', label: 'Tabs above the canvas' },
    { value: 'inspector', label: 'List in the inspector' },
  ];
  for (const p of places) {
    const option = document.createElement('option');
    option.value = p.value;
    option.textContent = p.label;
    place.appendChild(option);
  }
  place.value = settings.docsPlace;
  place.addEventListener('change', () =>
    updateSettings({ docsPlace: place.value as Settings['docsPlace'] }),
  );
  placeRow.append(placeLabel, place);
  dialog.appendChild(placeRow);

  dialog.append(
    checkboxOption(
      'Show the documents even when only one is open',
      'Otherwise the tabs or the list appear once a second document is open.',
      settings.docsAlways,
      (docsAlways) => updateSettings({ docsAlways }),
    ),
    checkboxOption(
      'Show tips',
      'The canvas shortcuts and short explanations in the inspector - also the lightbulb in ' +
        'the toolbar.',
      settings.showTips,
      (showTips) => updateSettings({ showTips }),
    ),
    checkboxOption(
      'Open examples and files in a new document',
      'Otherwise they replace the circuit on the canvas (Undo brings it back). An empty ' +
        'document is used either way.',
      settings.openInNewDoc,
      (openInNewDoc) => updateSettings({ openInNewDoc }),
    ),
  );

  // Desktop app: updates - the one thing that ever goes online, and the switch to keep it off.
  if (desktopBridge()) {
    const heading2 = document.createElement('h3');
    heading2.className = 'inspectorSectionHeading';
    heading2.textContent = 'Updates';
    dialog.appendChild(heading2);
    if (updatesSupported()) {
      dialog.appendChild(
        checkboxOption(
          'Check for updates (connects to GitHub)',
          'At start, PneuGineer asks GitHub whether there is a newer version and downloads it. ' +
            'Off: the app never connects to the internet - it works completely offline.',
          settings.checkUpdates,
          (checkUpdates) => updateSettings({ checkUpdates }),
        ),
      );
      const row = document.createElement('div');
      row.className = 'settingsUpdateRow';
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'btn';
      checkBtn.textContent = 'Check now';
      checkBtn.addEventListener('click', () => checkForUpdatesNow());
      const statusEl = document.createElement('span');
      statusEl.className = 'inspectorHint';
      const showStatus = (): void => {
        statusEl.textContent = describeUpdateStatus();
      };
      showStatus();
      onUpdateStatus(showStatus);
      row.append(checkBtn, statusEl);
      dialog.appendChild(row);
    } else {
      const flatpak = document.createElement('p');
      flatpak.className = 'inspectorHint';
      flatpak.textContent =
        'This version doesn\u2019t update itself: on Linux, update with "flatpak update", or ' +
        'install a newer PneuGineer.flatpak from the GitHub release page. It never connects to ' +
        'the internet by itself.';
      dialog.appendChild(flatpak);
    }
  }

  const note = document.createElement('p');
  note.className = 'inspectorHint';
  note.textContent =
    'Settings are kept in this browser. Every open document is kept here too, so they are ' +
    'all back after a reload - save to a file to keep a circuit for good.';
  dialog.appendChild(note);

  function close(): void {
    backdrop.remove();
    window.removeEventListener('keydown', onKeydown);
  }
  function onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') close();
  }
  window.addEventListener('keydown', onKeydown);

  document.body.appendChild(backdrop);
}
