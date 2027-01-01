import type { Component } from '../core/types';
import { PORT_END_LABELS, type SilencerOption } from '../components/shared/silencer';
import { FLOW_ARROWS_LABELS, type FlowArrows } from '../components/shared/cells52';
import { BUTTON_HEAD_LABELS, type ButtonHead } from '../components/shared/buttonSymbol';
import {
  DEFAULT_EFFICIENCY_PCT,
  MAX_EFFICIENCY_PCT,
  MIN_EFFICIENCY_PCT,
} from '../components/cylinderLosses';
import type { ProjectBarRefs } from './projectBar';
import { openTipsDialog } from './tipsDialog';
import { openComponentGuide } from './componentGuide';
import { guideEntryForType } from '../guide';
import { openTermsDialog } from './termsDialog';
import { desktopBridge } from '../app/desktopBridge';
import { MAX_PICTURE_WIDTH, MIN_PICTURE_WIDTH, PICTURE_TYPE } from '../components/picture';
import { choosePictureFor } from '../interaction/pictures';
import { renderValveConfigurator } from './valveConfigurator';
import { VALVE_52_CONFIGURABLE_TYPE } from '../components/valve52Configurable';
import { VALVE_53_CONFIGURABLE_TYPE } from '../components/valve53Configurable';
import { renderDocumentListSection } from './documentTabs';
import { onDocumentsChange } from '../app/documents';
import { onSettingsChange } from '../app/settings';
import { hasPart, isHose } from '../bom/bom';
import { createIcon, type IconName } from './icons';
import { renderBomSettings, renderHoseSection, renderPartSection } from './partSection';
import { iconButton } from './iconButton';
import { canEdit } from '../app/modes';
import {
  alignComponents,
  distributeComponents,
  type AlignMode,
  type DistributeAxis,
} from '../interaction/align';
import { appState } from '../app/AppState';
import {
  defaultCriticalRatio,
  defaultFlowRating,
  defaultNominalFlow,
  flowRatingOf,
  hasFlowRating,
  MAX_CRITICAL_RATIO,
  MAX_FLOW_RATING,
  MAX_NOMINAL_FLOW,
  MIN_CRITICAL_RATIO,
  MIN_FLOW_RATING,
  MIN_NOMINAL_FLOW,
  nominalFlowOf,
  setCriticalRatio,
  setFlowRating,
  setNominalFlow,
} from '../sim/flowRatings';
import { loadFlowRatingUnit, saveFlowRatingUnit } from '../app/flowUnitPreference';
import { getSelectedComponents, onSelectionChange } from '../interaction/selection';
import { redrawAllConnections } from '../wires/connection';
import { setPageFrameSize, renderPageFrame, type PageFrameSize } from './pageFrame';
import { openRevisionsWindow } from './revisionsWindow';
import { chooseLogo, setLogo, setLogoShown } from './titleLogo';
import { keepOwnLogo, ownLogo } from '../app/ownLogo';
import { ONE_WAY_FLOW_CONTROL_VALVE_TYPE } from '../components/oneWayFlowControlValve';
import { THROTTLE_VALVE_TYPE } from '../components/throttleValve';
import { PRESSURE_REDUCING_VALVE_TYPE } from '../components/pressureReducingValve';
import { SOURCE_PRESSURE } from '../sim/constants';
import { QUICK_EXHAUST_VALVE_TYPE } from '../components/quickExhaustValve';
import { TIME_DELAY_VALVE_TYPE } from '../components/timeDelayValve';
import { PRESSURE_SEQUENCE_VALVE_TYPE } from '../components/pressureSequenceValve';
import { COUNTER_TYPE, MAX_PRESET } from '../components/counter';
import {
  LIMIT_VALVE_32_TYPE,
  ROLLER_KIND_LABELS,
  type RollerKind,
} from '../components/limitValve32';
import { PUSH_BUTTON_32_TYPE } from '../components/pushButton32';
import { AIR_VALVE_32_TYPE } from '../components/airValve32';
import { CYLINDER_DOUBLE_TYPE } from '../components/cylinderDouble';
import { CYLINDER_SINGLE_TYPE } from '../components/cylinderSingle';
import { VALVE_52_TYPE } from '../components/valve52';
import { VALVE_52_MONO_TYPE } from '../components/valve52Mono';
import {
  nextSensorLabel,
  isSensorLabelInUse,
  isSensorKeyBoundElsewhere,
  listAllSensorLabels,
  type CylinderSensor,
} from '../components/shared/sensorPositions';
import { swapComponentType } from '../interaction/valveActuatorSwap';
import { JUNCTION_TYPE } from '../components/junction';
import { VALVE_53_MONO_TYPE } from '../components/valve53Mono';
import { PLC_TYPE } from '../components/plc';
import {
  ELEC_CONTACT_TYPE,
  ELEC_COIL_TYPE,
  ELEC_SOLENOID_TYPE,
  ELEC_PUSH_BUTTON_TYPE,
  ELEC_CHANGEOVER_TYPE,
} from '../components/electrical';
import {
  VALVE_52_SOLENOID_TYPE,
  VALVE_52_SOLENOID_DOUBLE_TYPE,
  VALVE_53_SOLENOID_TYPE,
} from '../components/solenoidValves';
import { NOTE_STYLES, TEXT_ANNOTATION_TYPE } from '../components/textAnnotation';

type FieldLabel = string | ((comp: Component) => string);

interface NumberField {
  kind: 'number';
  key: string;
  label: FieldLabel;
  min?: number;
  max?: number;
  step?: number;
}

interface TextField {
  kind: 'text';
  key: string;
  label: FieldLabel;
}

/** A snapshot value shown for reference but not directly editable - e.g. the PLC's program text,
 * which is now generated from its graphical editor (see plcEditorDialog.ts) rather than typed. */
interface ReadonlyTextField {
  kind: 'readonlyText';
  key: string;
  label: FieldLabel;
}

/** A plain boolean snapshot key/value, e.g. a cylinder's "show force" toggle. */
interface CheckboxField {
  kind: 'checkbox';
  key: string;
  label: FieldLabel;
}

/** A limit switch's sensor key, shown as a dropdown of every sensor label that actually exists
 * in the project rather than free text - binding becomes a choice, not something that can
 * silently typo-mismatch a cylinder's signal. */
interface SensorKeySelectField {
  kind: 'sensorKeySelect';
  key: string;
  label: FieldLabel;
}

/** An open-ended, addable/removable list of named ranges - currently only a cylinder's sensors,
 * each read/written as a whole array under `arrayKey` rather than one scalar key per field. */
interface SensorListField {
  kind: 'sensorList';
  arrayKey: string;
  min?: number;
  max?: number;
  step?: number;
}

/** A choice between whole component types (see interaction/valveActuatorSwap.ts's own doc for
 * why, e.g. push-button vs limit-switch vs air-piloted, or a 5/2 valve's bistable vs monostable
 * pilot), not a scalar snapshot field - shown as a dropdown that replaces the component in place
 * when changed, reconnecting every wire whose port exists on both. */
interface ActuatorModeField {
  kind: 'actuatorMode';
  label: string;
  options: Array<{ type: string; label: string }>;
}

/** A component's own identifying label (currently just a cylinder's letter), renamed through
 * `comp.renameLabel()` rather than a plain snapshot key/value - that's what cascades the rename
 * into the cylinder's sensor labels and anything bound to them. */
interface RelabelField {
  kind: 'relabel';
  label: FieldLabel;
}

/** A single-acting cylinder's push/pull mode, switched through `comp.setCylinderMode()` rather
 * than a plain snapshot key/value - that's what snaps the piston straight to the new mode's own
 * default rest position instead of just changing which end pressurizing port A extends toward. */
interface CylinderModeField {
  kind: 'cylinderMode';
}

/** What one of this valve's exhaust ports ends in - an open port, a plain exhaust or a silencer
 * (shared/silencer.ts) - a plain snapshot key/value, rendered as a dropdown. `port` is the actual port key this attaches to (e.g. "3"), checked against
 * live wiring before a silencer is allowed on - a port already carrying a wire can't also take
 * one, since the two occupy the same physical connection point. */
interface SilencerField {
  kind: 'silencer';
  key: string;
  port: string;
  label: FieldLabel;
}

/** A plain snapshot key/value picked from a fixed list, e.g. a note's style. */
interface SelectField {
  kind: 'select';
  key: string;
  label: FieldLabel;
  options: Array<{ value: string; label: string }>;
}

/** A cylinder's losses: typical seal friction, or an efficiency η (components/cylinderLosses.ts). */
interface CylinderLossesField {
  kind: 'cylinderLosses';
}

/** A cylinder's size on one row - Ø bore / rod - stroke, in mm - under a line saying so. */
interface CylinderDimsField {
  kind: 'cylinderDims';
}

/** A 5/2 valve's actuation, set visually - see ui/valveConfigurator.ts. */
interface ValveConfiguratorField {
  kind: 'valveConfigurator';
}

/** A button that does something to the component, e.g. choose a picture's image. */
interface ActionField {
  kind: 'action';
  label: FieldLabel;
  run(comp: Component): void;
}

/** Several checkboxes side by side on one row. */
interface CheckboxRowField {
  kind: 'checkboxRow';
  boxes: Array<{ key: string; label: string }>;
}

/** Free text over several lines, e.g. a note's own text. */
interface MultilineTextField {
  kind: 'multilineText';
  key: string;
  label: FieldLabel;
}

type InspectorField =
  | CylinderLossesField
  | ValveConfiguratorField
  | ActionField
  | CylinderDimsField
  | CheckboxRowField
  | SelectField
  | MultilineTextField
  | NumberField
  | TextField
  | ReadonlyTextField
  | CheckboxField
  | SensorListField
  | ActuatorModeField
  | SensorKeySelectField
  | RelabelField
  | CylinderModeField
  | SilencerField;

const ACTUATOR_MODES: Array<{ type: string; label: string }> = [
  { type: PUSH_BUTTON_32_TYPE, label: 'Push button' },
  { type: LIMIT_VALVE_32_TYPE, label: 'Limit switch' },
  { type: AIR_VALVE_32_TYPE, label: 'Air-piloted' },
];

const ELEC_CONTACT_MODES: Array<{ type: string; label: string }> = [
  { type: ELEC_CONTACT_TYPE, label: 'Contact (relay / sensor)' },
  { type: ELEC_PUSH_BUTTON_TYPE, label: 'Push button' },
];

const ELEC_COIL_MODES: Array<{ type: string; label: string }> = [
  { type: ELEC_COIL_TYPE, label: 'Relay coil' },
  { type: ELEC_SOLENOID_TYPE, label: 'Solenoid (valve coil)' },
];

/** Every 5/2 and 5/3 valve: its actuation set visually (which can turn a fixed type into the
 * configurable valve), then its exhaust silencers. */
const VALVE_52_FIELDS: InspectorField[] = [
  { kind: 'valveConfigurator' },
  { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  { kind: 'silencer', key: 'silencer5', port: '5', label: 'Port 5 end' },
];

const FLOW_ARROWS_FIELD: InspectorField = {
  kind: 'select',
  key: 'flowArrows',
  label: 'Flow arrows',
  options: (Object.keys(FLOW_ARROWS_LABELS) as FlowArrows[]).map((value) => ({
    value,
    label: FLOW_ARROWS_LABELS[value],
  })),
};
const VALVE_52_ONLY_FIELDS: InspectorField[] = [...VALVE_52_FIELDS, FLOW_ARROWS_FIELD];

const BUTTON_HEAD_FIELD: InspectorField = {
  kind: 'select',
  key: 'buttonHead',
  label: 'Button symbol',
  options: (Object.keys(BUTTON_HEAD_LABELS) as ButtonHead[]).map((value) => ({
    value,
    label: BUTTON_HEAD_LABELS[value],
  })),
};

const INSPECTOR_FIELDS: Record<string, InspectorField[]> = {
  [ONE_WAY_FLOW_CONTROL_VALVE_TYPE]: [
    { kind: 'number', key: 'flowPct', label: 'Reverse flow %', min: 0, max: 100, step: 5 },
  ],
  [THROTTLE_VALVE_TYPE]: [
    { kind: 'number', key: 'flowPct', label: 'Flow %', min: 0, max: 100, step: 5 },
    { kind: 'silencer', key: 'silencerIN', port: 'IN', label: 'IN end' },
    { kind: 'silencer', key: 'silencerOUT', port: 'OUT', label: 'OUT end' },
  ],
  [PRESSURE_REDUCING_VALVE_TYPE]: [
    {
      kind: 'number',
      key: 'outletPressure',
      label: 'Set pressure (bar)',
      min: 0,
      max: SOURCE_PRESSURE,
      step: 0.5,
    },
  ],
  [QUICK_EXHAUST_VALVE_TYPE]: [
    { kind: 'checkbox', key: 'showPortNumbers', label: 'Show port numbers' },
  ],
  [TIME_DELAY_VALVE_TYPE]: [
    { kind: 'number', key: 'delaySec', label: 'Delay (s)', min: 0, max: 30, step: 0.1 },
    { kind: 'checkbox', key: 'normallyOpen', label: 'Normally open (NO)' },
    { kind: 'checkbox', key: 'offDelay', label: 'Off-delay' },
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [COUNTER_TYPE]: [
    { kind: 'number', key: 'preset', label: 'Preset count', min: 1, max: MAX_PRESET, step: 1 },
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [PRESSURE_SEQUENCE_VALVE_TYPE]: [
    {
      kind: 'number',
      key: 'setPressure',
      label: 'Switching pressure (bar)',
      min: 0,
      max: 6,
      step: 0.1,
    },
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [PUSH_BUTTON_32_TYPE]: [
    { kind: 'actuatorMode', label: 'Control mode', options: ACTUATOR_MODES },
    { kind: 'checkbox', key: 'normallyOpen', label: 'Normally open (NO)' },
    BUTTON_HEAD_FIELD,
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [LIMIT_VALVE_32_TYPE]: [
    { kind: 'actuatorMode', label: 'Control mode', options: ACTUATOR_MODES },
    { kind: 'checkbox', key: 'normallyOpen', label: 'Normally open (NO)' },
    { kind: 'sensorKeySelect', key: 'sensorKey', label: 'Sensor key' },
    {
      kind: 'select',
      key: 'roller',
      label: 'Roller',
      options: (Object.keys(ROLLER_KIND_LABELS) as RollerKind[]).map((value) => ({
        value,
        label: ROLLER_KIND_LABELS[value],
      })),
    },
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [AIR_VALVE_32_TYPE]: [
    { kind: 'actuatorMode', label: 'Control mode', options: ACTUATOR_MODES },
    { kind: 'checkbox', key: 'normallyOpen', label: 'Normally open (NO)' },
    { kind: 'silencer', key: 'silencer3', port: '3', label: 'Port 3 end' },
  ],
  [VALVE_52_TYPE]: VALVE_52_ONLY_FIELDS,
  [VALVE_52_MONO_TYPE]: VALVE_52_ONLY_FIELDS,
  [VALVE_52_CONFIGURABLE_TYPE]: VALVE_52_ONLY_FIELDS,
  [VALVE_53_CONFIGURABLE_TYPE]: VALVE_52_FIELDS,
  [VALVE_53_MONO_TYPE]: VALVE_52_FIELDS,
  [CYLINDER_DOUBLE_TYPE]: [
    { kind: 'relabel', label: 'Cylinder letter' },
    { kind: 'cylinderDims' },
    { kind: 'number', key: 'massKg', label: 'Moving mass (kg)', min: 0.1, max: 1000, step: 0.5 },
    { kind: 'number', key: 'loadN', label: 'Load force (N)', min: -10000, max: 10000, step: 10 },
    { kind: 'cylinderLosses' },
    {
      kind: 'checkboxRow',
      boxes: [
        { key: 'startExtended', label: 'Start extended' },
        { key: 'showForce', label: 'Show force' },
      ],
    },
    { kind: 'sensorList', arrayKey: 'sensors', min: 0, max: 100, step: 1 },
    { kind: 'checkbox', key: 'showSensorMarks', label: 'Show sensor marks in the diagram' },
  ],
  [CYLINDER_SINGLE_TYPE]: [
    { kind: 'relabel', label: 'Cylinder letter' },
    { kind: 'cylinderMode' },
    { kind: 'cylinderDims' },
    { kind: 'number', key: 'massKg', label: 'Moving mass (kg)', min: 0.1, max: 1000, step: 0.5 },
    { kind: 'number', key: 'loadN', label: 'Load force (N)', min: -10000, max: 10000, step: 10 },
    { kind: 'cylinderLosses' },
    { kind: 'checkbox', key: 'showForce', label: 'Show force' },
    { kind: 'sensorList', arrayKey: 'sensors', min: 0, max: 100, step: 1 },
    { kind: 'checkbox', key: 'showSensorMarks', label: 'Show sensor marks in the diagram' },
  ],
  [PICTURE_TYPE]: [
    {
      kind: 'action',
      label: (comp) => (comp.snapshot().src ? 'Replace picture…' : 'Choose picture…'),
      run: (comp) => void choosePictureFor(comp),
    },
    {
      kind: 'number',
      key: 'width',
      label: 'Width (px)',
      min: MIN_PICTURE_WIDTH,
      max: MAX_PICTURE_WIDTH,
      step: 10,
    },
  ],
  [TEXT_ANNOTATION_TYPE]: [
    {
      kind: 'select',
      key: 'style',
      label: 'Style',
      options: Object.entries(NOTE_STYLES).map(([value, def]) => ({ value, label: def.label })),
    },
    { kind: 'multilineText', key: 'text', label: 'Text' },
  ],
  [ELEC_CONTACT_TYPE]: [
    { kind: 'actuatorMode', label: 'Type', options: ELEC_CONTACT_MODES },
    { kind: 'text', key: 'key', label: 'Signal (relay coil or sensor, e.g. K1, A1)' },
    { kind: 'checkbox', key: 'normallyClosed', label: 'Normally closed (NC)' },
  ],
  [ELEC_PUSH_BUTTON_TYPE]: [
    { kind: 'actuatorMode', label: 'Type', options: ELEC_CONTACT_MODES },
    { kind: 'checkbox', key: 'normallyClosed', label: 'Normally closed (NC)' },
    { kind: 'checkbox', key: 'detent', label: 'Detent (latching)' },
  ],
  [ELEC_CHANGEOVER_TYPE]: [
    { kind: 'text', key: 'key', label: 'Signal (relay coil or sensor, e.g. K1, A1)' },
  ],
  [PLC_TYPE]: [
    {
      kind: 'readonlyText',
      key: 'program',
      label: 'Program (double-click the PLC to edit)',
    },
  ],
  [ELEC_COIL_TYPE]: [
    { kind: 'actuatorMode', label: 'Type', options: ELEC_COIL_MODES },
    { kind: 'text', key: 'key', label: 'Name (e.g. K1)' },
  ],
  [ELEC_SOLENOID_TYPE]: [
    { kind: 'actuatorMode', label: 'Type', options: ELEC_COIL_MODES },
    { kind: 'text', key: 'key', label: 'Name - same as the valve coil it drives (e.g. Y1)' },
  ],
  [VALVE_52_SOLENOID_TYPE]: VALVE_52_ONLY_FIELDS,
  [VALVE_52_SOLENOID_DOUBLE_TYPE]: VALVE_52_ONLY_FIELDS,
  [VALVE_53_SOLENOID_TYPE]: VALVE_52_FIELDS,
};

function resolveLabel(label: FieldLabel, comp: Component): string {
  return typeof label === 'function' ? label(comp) : label;
}

/** Uses each component's own snapshot()/restore() as an implicit get/set for one field,
 * so the inspector doesn't need a bespoke setter API per component type. markDirty() is what
 * makes the edit undo-able and autosaved (same as any other project change) - it also fires
 * appState's onChange, which is what lets a limit switch notice when some *other* one's sensor
 * key changed and recheck whether it now shares a label with it. */
function updateComponentField(comp: Component, key: string, value: unknown): void {
  comp.restore({ ...comp.snapshot(), [key]: value });
  redrawAllConnections();
  appState.markDirty();
}

/** The component's flow rating and critical ratio b (see sim/flowRatings.ts): its own values
 * if set, otherwise left empty with its kind's typical value shown as the placeholder - clearing
 * a field goes back to that default. The rating can be given either as the sonic conductance C
 * or as the standard nominal flow in Nl/min (the unit choice is remembered); whichever is
 * entered is what's kept. Only flow simulation mode uses them. */
function renderFlowRatingField(container: HTMLElement, comp: Component, refresh: () => void): void {
  const unitRow = document.createElement('label');
  unitRow.className = 'inspectorRow';
  const unitSpan = document.createElement('span');
  unitSpan.textContent = 'Flow rating given as';
  const unitSelect = document.createElement('select');
  unitSelect.className = 'flowRatingUnit';
  unitSelect.append(
    new Option('C (dm³/s·bar)', 'C'),
    new Option('Standard flow (Nl/min)', 'Nl/min'),
  );
  const unit = loadFlowRatingUnit();
  unitSelect.value = unit;
  unitSelect.addEventListener('change', () => {
    saveFlowRatingUnit(unitSelect.value === 'Nl/min' ? 'Nl/min' : 'C');
    refresh();
  });
  unitRow.append(unitSpan, unitSelect);
  container.appendChild(unitRow);

  const row = (
    label: string,
    title: string,
    className: string,
    attrs: { min: number; max: number; step: number; typical: number; value: number | undefined },
    apply: (v: number | null) => void,
  ): void => {
    const el = document.createElement('label');
    el.className = 'inspectorRow';
    el.title = title;
    const span = document.createElement('span');
    span.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.className = className;
    input.min = String(attrs.min);
    input.max = String(attrs.max);
    input.step = String(attrs.step);
    input.placeholder = String(attrs.typical);
    input.value = attrs.value === undefined ? '' : String(attrs.value);
    input.addEventListener('change', () => {
      apply(input.value.trim() === '' ? null : Number(input.value));
      appState.markDirty();
      refresh();
    });
    el.append(span, input);
    container.appendChild(el);
  };

  const hasOwn = comp.flowRating !== undefined || comp.flowNominal !== undefined;
  if (unit === 'Nl/min') {
    row(
      'Standard flow (Nl/min)',
      'Standard nominal flow at 6 bar in, 5 bar out - as valve data sheets quote it. Used in Flow simulation; empty uses the typical value.',
      'flowRatingInput',
      {
        min: MIN_NOMINAL_FLOW,
        max: MAX_NOMINAL_FLOW,
        step: 5,
        typical: Math.round(defaultNominalFlow(comp.type)),
        value: hasOwn ? Math.round(nominalFlowOf(comp) * 10) / 10 : undefined,
      },
      (v) => setNominalFlow(comp, v),
    );
  } else {
    row(
      'Flow rating C (dm³/s·bar)',
      'Sonic conductance C (ISO 6358): how much air this component can pass. Used in Flow simulation; empty uses the typical value.',
      'flowRatingInput',
      {
        min: MIN_FLOW_RATING,
        max: MAX_FLOW_RATING,
        step: 0.05,
        typical: defaultFlowRating(comp.type),
        value: hasOwn ? Math.round(flowRatingOf(comp) * 1000) / 1000 : undefined,
      },
      (v) => setFlowRating(comp, v),
    );
  }
  row(
    'Critical ratio b',
    'Critical pressure ratio b (ISO 6358): below this downstream/upstream pressure ratio the flow is choked. Used in Flow simulation; empty uses the typical value.',
    'criticalRatioInput',
    {
      min: MIN_CRITICAL_RATIO,
      max: MAX_CRITICAL_RATIO,
      step: 0.05,
      typical: defaultCriticalRatio(comp.type),
      value: comp.flowCriticalRatio,
    },
    (v) => setCriticalRatio(comp, v),
  );
}

function renderSelectField(
  container: HTMLElement,
  comp: Component,
  field: SelectField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';
  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);
  const select = document.createElement('select');
  select.setAttribute('aria-label', span.textContent);
  for (const opt of field.options) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    select.appendChild(o);
  }
  select.value = String(snap[field.key] ?? field.options[0]?.value ?? '');
  select.addEventListener('change', () => updateComponentField(comp, field.key, select.value));
  row.append(span, select);
  container.appendChild(row);
}

function renderMultilineTextField(
  container: HTMLElement,
  comp: Component,
  field: MultilineTextField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow inspectorRowStacked';
  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);
  const area = document.createElement('textarea');
  area.rows = 4;
  area.value = String(snap[field.key] ?? '');
  area.addEventListener('change', () => updateComponentField(comp, field.key, area.value));
  row.append(span, area);
  container.appendChild(row);
}

function renderNumberOrTextField(
  container: HTMLElement,
  comp: Component,
  field: NumberField | TextField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  const input = document.createElement('input');
  input.type = field.kind === 'number' ? 'number' : 'text';
  if (field.kind === 'number') {
    if (field.min !== undefined) input.min = String(field.min);
    if (field.max !== undefined) input.max = String(field.max);
    if (field.step !== undefined) input.step = String(field.step);
  }
  input.value = String(snap[field.key] ?? '');

  input.addEventListener('change', () => {
    const value = field.kind === 'number' ? Number(input.value) : input.value;
    updateComponentField(comp, field.key, value);
  });

  row.append(span, input);
  container.appendChild(row);
}

/** "Losses given as": typical seal friction (worked out from the bore), or an efficiency η - the
 * rod then gives F = p·A·η. Only flow simulation and the force display use it. */
function renderCylinderLossesField(
  container: HTMLElement,
  comp: Component,
  snap: Record<string, unknown>,
  refresh: () => void,
): void {
  const mode = snap.lossMode === 'efficiency' ? 'efficiency' : 'friction';
  const row = document.createElement('label');
  row.className = 'inspectorRow';
  const span = document.createElement('span');
  span.textContent = 'Losses given as';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Losses given as');
  select.append(
    new Option('Typical seal friction', 'friction'),
    new Option('Efficiency η (%)', 'efficiency'),
  );
  select.value = mode;
  select.addEventListener('change', () => {
    updateComponentField(comp, 'lossMode', select.value);
    refresh();
  });
  row.append(span, select);
  container.appendChild(row);

  const hint = document.createElement('p');
  hint.className = 'inspectorHint tipText';
  if (mode === 'efficiency') {
    renderNumberOrTextField(
      container,
      comp,
      {
        kind: 'number',
        key: 'efficiencyPct',
        label: 'Efficiency η (%)',
        min: MIN_EFFICIENCY_PCT,
        max: MAX_EFFICIENCY_PCT,
        step: 1,
      },
      snap,
    );
    const eta = Number(snap.efficiencyPct ?? DEFAULT_EFFICIENCY_PCT);
    hint.textContent =
      `The seals take ${(100 - eta).toFixed(0)} % of the driving chamber's force: the rod ` +
      'gives F = p·A·η, and the piston moves only once that exceeds the load. Used in Flow ' +
      'simulation and by Show force.';
  } else {
    hint.textContent =
      'Seal friction of a typical cylinder this size: a few percent of its force at 6 bar. ' +
      'Used in Flow simulation.';
  }
  container.appendChild(hint);
}

/** Ø bore / rod - stroke, in mm, as three small boxes on one row under a line naming them. */
function renderCylinderDimsField(
  container: HTMLElement,
  comp: Component,
  snap: Record<string, unknown>,
): void {
  const caption = document.createElement('div');
  caption.className = 'inspectorCaption';
  caption.textContent = 'Bore / rod Ø - stroke (mm)';
  const row = document.createElement('div');
  row.className = 'inspectorRow inspectorDimsRow';
  const box = (key: string, label: string, max: number, step: number): HTMLInputElement => {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = String(max);
    input.step = String(step);
    input.value = String(snap[key] ?? '');
    input.title = label;
    input.setAttribute('aria-label', label);
    input.addEventListener('change', () => updateComponentField(comp, key, Number(input.value)));
    return input;
  };
  const text = (t: string): HTMLSpanElement => {
    const span = document.createElement('span');
    span.className = 'inspectorDimsSep';
    span.textContent = t;
    return span;
  };
  row.append(
    text('Ø'),
    box('boreDiameter', 'Bore diameter (mm)', 500, 1),
    text('/'),
    box('rodDiameter', 'Rod diameter (mm)', 500, 1),
    text('–'),
    box('strokeMm', 'Stroke (mm)', 2000, 10),
  );
  container.append(caption, row);
}

function renderActionField(container: HTMLElement, comp: Component, field: ActionField): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn inspectorActionBtn';
  btn.textContent = resolveLabel(field.label, comp);
  btn.addEventListener('click', () => field.run(comp));
  container.appendChild(btn);
}

/** Checkboxes side by side, each with its label after it. */
function renderCheckboxRowField(
  container: HTMLElement,
  comp: Component,
  field: CheckboxRowField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('div');
  row.className = 'inspectorRow inspectorCheckboxRow';
  for (const { key, label } of field.boxes) {
    const item = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(snap[key]);
    checkbox.addEventListener('change', () => updateComponentField(comp, key, checkbox.checked));
    item.append(checkbox, document.createTextNode(` ${label}`));
    row.appendChild(item);
  }
  container.appendChild(row);
}

function renderReadonlyTextField(
  container: HTMLElement,
  comp: Component,
  field: ReadonlyTextField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow inspectorRowStacked';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  // A <textarea>, not an <input> - a single-line input silently drops newlines on assignment
  // (its own value-sanitization, not something this code controls), which would otherwise run
  // a multi-statement program together into one unreadable line.
  const value = String(snap[field.key] ?? '');
  const input = document.createElement('textarea');
  input.className = 'inspectorReadonlyText';
  input.readOnly = true;
  input.rows = Math.max(2, Math.min(6, value.split('\n').length));
  input.value = value;

  row.append(span, input);
  container.appendChild(row);
}

function renderCheckboxField(
  container: HTMLElement,
  comp: Component,
  field: CheckboxField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = Boolean(snap[field.key]);
  checkbox.addEventListener('change', () => {
    updateComponentField(comp, field.key, checkbox.checked);
  });

  row.append(span, checkbox);
  container.appendChild(row);
}

function renderActuatorModeField(
  container: HTMLElement,
  comp: Component,
  field: ActuatorModeField,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = field.label;

  const select = document.createElement('select');
  for (const mode of field.options) {
    const option = document.createElement('option');
    option.value = mode.type;
    option.textContent = mode.label;
    select.appendChild(option);
  }
  select.value = comp.type;

  select.addEventListener('change', () => {
    if (select.value !== comp.type) swapComponentType(comp, select.value);
    // swapComponentType replaces the component and re-selects the new one, which triggers
    // onSelectionChange -> refresh() on its own - nothing more to do here.
  });

  row.append(span, select);
  container.appendChild(row);
}

const CYLINDER_MODES: Array<{ value: 'push' | 'pull'; label: string }> = [
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
];

function renderCylinderModeField(
  container: HTMLElement,
  comp: Component,
  onChange: () => void,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = 'Mode';

  const select = document.createElement('select');
  for (const m of CYLINDER_MODES) {
    const option = document.createElement('option');
    option.value = m.value;
    option.textContent = m.label;
    select.appendChild(option);
  }
  select.value = (comp.snapshot() as Record<string, unknown>).mode as string;

  select.addEventListener('change', () => {
    comp.setCylinderMode?.(select.value as 'push' | 'pull');
    onChange();
  });

  row.append(span, select);
  container.appendChild(row);
}

function isPortWired(compId: number, port: string): boolean {
  return appState.connections.some(
    (c) =>
      (c.from.id === compId && c.from.port === port) || (c.to.id === compId && c.to.port === port),
  );
}

function renderSilencerField(
  container: HTMLElement,
  comp: Component,
  field: SilencerField,
  snap: Record<string, unknown>,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  const select = document.createElement('select');
  for (const value of Object.keys(PORT_END_LABELS) as SilencerOption[]) {
    select.appendChild(new Option(PORT_END_LABELS[value], value));
  }
  const current = (snap[field.key] as string) ?? 'none';
  select.value = current;

  select.addEventListener('change', () => {
    // A wired port is already physically occupied - nothing else can go there. Attaching a
    // wire to an already-occupied port is separately blocked at the port itself (see
    // shared/silencer.ts's setSilencerState, which disables the port while an end is on).
    if (select.value !== 'none' && isPortWired(comp.id, field.port)) {
      flashRejected(select, current);
      return;
    }
    updateComponentField(comp, field.key, select.value);
  });

  row.append(span, select);
  container.appendChild(row);
}

function renderSensorKeySelectField(
  container: HTMLElement,
  comp: Component,
  field: SensorKeySelectField,
  snap: Record<string, unknown>,
  onChange: () => void,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  const select = document.createElement('select');
  const current = String(snap[field.key] ?? '');
  const options = listAllSensorLabels();

  // Always available, including alongside a real binding - unbinding one switch is how a label
  // gets freed up to swap with another's without having to move either off to the side first:
  // clear one switch's label, give its now-free label to the other, then give the first switch
  // what the other just gave up.
  const noneOpt = document.createElement('option');
  noneOpt.value = '';
  noneOpt.textContent = '(none)';
  select.appendChild(noneOpt);

  // The current binding stays selectable even if it doesn't match any sensor that exists right
  // now (its cylinder was deleted, or this was typed in before the field became a dropdown) -
  // switching it away is a deliberate choice, not something losing the value should force.
  const currentExists = options.some((o) => o.label.toUpperCase() === current.toUpperCase());
  if (current && !currentExists) {
    const opt = document.createElement('option');
    opt.value = current;
    opt.textContent = `${current} (not found)`;
    select.appendChild(opt);
  }
  // A label already used by another limit switch stays selectable - two switches can
  // legitimately react to the same sensor (a real circuit might fan one signal out to several
  // valves) - just marked, so picking one is an informed choice rather than a surprise.
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o.label;
    const takenElsewhere =
      o.label.toUpperCase() !== current.toUpperCase() &&
      isSensorKeyBoundElsewhere(o.label, comp.id);
    opt.textContent = takenElsewhere
      ? `${o.label} — ${o.cylinderName} (also used)`
      : `${o.label} — ${o.cylinderName}`;
    select.appendChild(opt);
  }
  select.value = current;

  select.addEventListener('change', () => {
    updateComponentField(comp, field.key, select.value);
    // Whether this switch (now) duplicates another, and whether any *other* option should read
    // "(also used)", both depend on the value just picked - re-render so the warning and the
    // rest of the list reflect it immediately instead of only on the next selection change.
    onChange();
  });

  row.append(span, select);
  container.appendChild(row);

  // The symbol's own sensor-key text also turns red for this (see limitValve32.ts) - this is
  // the same check surfaced in the inspector, in case the symbol isn't currently in view.
  if (current && isSensorKeyBoundElsewhere(current, comp.id)) {
    const warning = document.createElement('p');
    warning.className = 'inspectorWarning';
    warning.textContent = `Another limit switch is also bound to "${current}".`;
    container.appendChild(warning);
  }
}

/** Briefly flags `input` as rejected (a duplicate label, or some other invalid value) without a
 * popup - just a red outline that clears itself, plus reverting the value the user tried to
 * commit. */
function flashRejected(input: HTMLInputElement | HTMLSelectElement, revertTo: string): void {
  input.value = revertTo;
  input.classList.add('inspectorFieldError');
  window.setTimeout(() => input.classList.remove('inspectorFieldError'), 1000);
}

function renderRelabelField(
  container: HTMLElement,
  comp: Component,
  field: RelabelField,
  onChange: () => void,
): void {
  const row = document.createElement('label');
  row.className = 'inspectorRow';

  const span = document.createElement('span');
  span.textContent = resolveLabel(field.label, comp);

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 1;
  const current = String(comp.snapshot().letter ?? '');
  input.value = current;

  input.addEventListener('change', () => {
    if (!comp.renameLabel?.(input.value)) {
      flashRejected(input, current);
      return;
    }
    // A rename cascades into the sensor list's labels (and possibly other components' sensor
    // key bindings) - re-render so this panel's own sensor rows pick up their new names right
    // away instead of only on the next selection change.
    onChange();
  });

  row.append(span, input);
  container.appendChild(row);
}

/** Renders the sensor list as its own section (explanation, one row per sensor with a live
 * slider, an Add button) and re-renders `onChange` after every add/remove, since the row count
 * itself can change. */
function renderSensorListField(
  container: HTMLElement,
  comp: Component,
  field: SensorListField,
  snap: Record<string, unknown>,
  onChange: () => void,
): void {
  const sensors = (snap[field.arrayKey] as CylinderSensor[] | undefined) ?? [];
  const lo = field.min ?? 0;
  const hi = field.max ?? 100;

  const heading = document.createElement('div');
  heading.className = 'inspectorSectionHeading';
  heading.textContent = 'Sensors';
  container.appendChild(heading);

  // Always shown (not only as a tip): how the sensors relate to the switches that read them.
  const hint = document.createElement('p');
  hint.className = 'inspectorHint';
  hint.textContent =
    'A sensor is on while the piston is within its range (0% = in, 100% = out). A limit ' +
    'valve, roller or contact given the same name (e.g. A1) switches with it.';
  container.appendChild(hint);

  function writeSensors(next: CylinderSensor[]): void {
    updateComponentField(comp, field.arrayKey, next);
    onChange();
  }

  sensors.forEach((sensor, index) => {
    const row = document.createElement('div');
    row.className = 'inspectorSensorRow';

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'inspectorSensorLabel';
    labelInput.value = sensor.label;
    labelInput.addEventListener('change', () => {
      const next = labelInput.value.trim();
      if (!next) {
        labelInput.value = sensor.label;
        return;
      }
      if (isSensorLabelInUse(next, { compId: comp.id, index })) {
        flashRejected(labelInput, sensor.label);
        return;
      }
      const updated = sensors.slice();
      updated[index] = { ...sensor, label: next };
      writeSensors(updated);
    });

    const fromInput = document.createElement('input');
    fromInput.type = 'number';
    const toInput = document.createElement('input');
    toInput.type = 'number';
    for (const el of [fromInput, toInput]) {
      el.min = String(lo);
      el.max = String(hi);
      if (field.step !== undefined) el.step = String(field.step);
    }
    fromInput.value = String(sensor.minPct);
    toInput.value = String(sensor.maxPct);

    const sliderWrap = document.createElement('div');
    sliderWrap.className = 'sensorSlider';
    const track = document.createElement('div');
    track.className = 'sensorSliderTrack';
    const fill = document.createElement('div');
    fill.className = 'sensorSliderRange';
    const minSlider = document.createElement('input');
    minSlider.type = 'range';
    minSlider.className = 'sensorSliderInput';
    const maxSlider = document.createElement('input');
    maxSlider.type = 'range';
    maxSlider.className = 'sensorSliderInput';
    for (const el of [minSlider, maxSlider]) {
      el.min = String(lo);
      el.max = String(hi);
      el.step = String(field.step ?? 1);
    }
    minSlider.value = String(sensor.minPct);
    maxSlider.value = String(sensor.maxPct);
    sliderWrap.append(track, fill, minSlider, maxSlider);

    function positionFill(minPct: number, maxPct: number): void {
      const span = hi - lo || 1;
      fill.style.left = `${((minPct - lo) / span) * 100}%`;
      fill.style.width = `${((maxPct - minPct) / span) * 100}%`;
    }
    positionFill(sensor.minPct, sensor.maxPct);

    function commitRange(minPct: number, maxPct: number): void {
      fromInput.value = String(minPct);
      toInput.value = String(maxPct);
      minSlider.value = String(minPct);
      maxSlider.value = String(maxPct);
      positionFill(minPct, maxPct);
      const updated = sensors.slice();
      updated[index] = { ...sensor, minPct, maxPct };
      writeSensors(updated);
    }

    fromInput.addEventListener('change', () => {
      const clamped = Math.min(Math.max(Number(fromInput.value), lo), hi);
      commitRange(clamped, Math.max(clamped, Number(toInput.value)));
    });
    toInput.addEventListener('change', () => {
      const clamped = Math.min(Math.max(Number(toInput.value), lo), hi);
      commitRange(Math.min(clamped, Number(fromInput.value)), clamped);
    });
    minSlider.addEventListener('input', () => {
      const v = Math.min(Number(minSlider.value), Number(maxSlider.value));
      minSlider.value = String(v);
      positionFill(v, Number(maxSlider.value));
    });
    minSlider.addEventListener('change', () => {
      commitRange(
        Number(minSlider.value),
        Math.max(Number(minSlider.value), Number(maxSlider.value)),
      );
    });
    maxSlider.addEventListener('input', () => {
      const v = Math.max(Number(maxSlider.value), Number(minSlider.value));
      maxSlider.value = String(v);
      positionFill(Number(minSlider.value), v);
    });
    maxSlider.addEventListener('change', () => {
      commitRange(
        Math.min(Number(minSlider.value), Number(maxSlider.value)),
        Number(maxSlider.value),
      );
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'inspectorRemoveBtn';
    removeBtn.textContent = '✕';
    removeBtn.title = 'Remove sensor';
    removeBtn.addEventListener('click', () => {
      writeSensors(sensors.filter((_, i) => i !== index));
    });

    const numbersRow = document.createElement('div');
    numbersRow.className = 'inspectorSensorNumbers';
    const sep = document.createElement('span');
    sep.className = 'inspectorRangeSep';
    sep.textContent = '–';
    numbersRow.append(labelInput, fromInput, sep, toInput, removeBtn);

    row.append(numbersRow, sliderWrap);
    container.appendChild(row);
  });

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn inspectorAddBtn';
  addBtn.textContent = '+ Add sensor';
  addBtn.addEventListener('click', () => {
    const letter = String(comp.snapshot().letter ?? '');
    const label = nextSensorLabel(letter);
    writeSensors([...sensors, { label, minPct: 45, maxPct: 55 }]);
  });
  container.appendChild(addBtn);
}

/** Types with no meaningful identifying name to show/hide/override - a wire junction only ever
 * exists as a side effect of splitting a wire, and a text annotation's own text already serves
 * that purpose, so neither gets the generic name section below. */
const NO_NAME_SECTION = new Set([JUNCTION_TYPE, TEXT_ANNOTATION_TYPE]);

/** Every component gets this, regardless of type: names are hidden by default (see
 * svgHelpers.ts) since a diagram with every symbol labeled gets noisy fast, but showing one
 * (and optionally overriding it with a custom name, e.g. "Clamp cylinder" instead of
 * "Cylinder A") is one checkbox + one text field away. */
function renderNameSection(
  container: HTMLElement,
  comp: Component,
  snap: Record<string, unknown>,
): void {
  // The heading carries the show/hide checkbox on its right; the name itself below (empty: the
  // default name, shown as the placeholder).
  const heading = document.createElement('label');
  heading.className = 'inspectorSectionHeading inspectorHeadingWithToggle';
  const title = document.createElement('span');
  title.textContent = 'Name';
  const show = document.createElement('span');
  show.className = 'inspectorHeadingToggle';
  const showCheckbox = document.createElement('input');
  showCheckbox.type = 'checkbox';
  showCheckbox.checked = Boolean(snap.showName);
  showCheckbox.title = 'Show the name in the diagram';
  showCheckbox.addEventListener('change', () => {
    updateComponentField(comp, 'showName', showCheckbox.checked);
  });
  show.append(showCheckbox, document.createTextNode(' Show'));
  heading.append(title, show);
  container.appendChild(heading);

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'inspectorNameInput';
  nameInput.placeholder = comp.el.querySelector('.compNameText')?.textContent ?? '';
  nameInput.value = (snap.customName as string | null) ?? '';
  nameInput.setAttribute('aria-label', 'Name');
  nameInput.addEventListener('change', () => {
    updateComponentField(comp, 'customName', nameInput.value.trim() || null);
  });
  container.appendChild(nameInput);
}

/** Opens the component guide at the page about this component. */
function renderAboutButton(container: HTMLElement, comp: Component): void {
  const entry = guideEntryForType(comp.type);
  if (!entry) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn inspectorTipsBtn inspectorAboutBtn';
  btn.append(createIcon('info'), document.createTextNode(`About: ${entry.title}`));
  btn.addEventListener('click', () => openComponentGuide(comp));
  container.appendChild(btn);
}

const PAGE_FRAME_OPTIONS: Array<{ value: PageFrameSize; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'a4', label: 'A4' },
  { value: 'a3', label: 'A3' },
];

/** Title-block metadata - project name, author, checked by, company - plus the page-frame size
 * picker, shown only while nothing is selected, same as Grid below. Project name mirrors the
 * sidebar's own name field (writes through `projectBar.setName` so both stay in sync); the rest
 * live only on `appState` and round-trip through the project file (see persistence/project.ts)
 * alongside it. Every field here also appears in the page frame's own title block (see
 * ui/pageFrame.ts), which is why each commit re-renders that too, not just this panel. */
function renderProjectInfoSection(container: HTMLElement, projectBar: ProjectBarRefs): void {
  const heading = document.createElement('div');
  heading.className = 'inspectorSectionHeading';
  heading.textContent = 'Project info';
  container.appendChild(heading);

  function fieldRow(
    label: string,
    type: 'text' | 'date',
    value: string,
    onCommit: (v: string) => void,
  ): void {
    const row = document.createElement('label');
    row.className = 'inspectorRow';
    const span = document.createElement('span');
    span.textContent = label;
    const input = document.createElement('input');
    input.type = type;
    input.className = 'inspectorCustomNameInput';
    input.value = value;
    input.addEventListener('change', () => {
      onCommit(input.value);
      renderPageFrame();
    });
    row.append(span, input);
    container.appendChild(row);
  }

  fieldRow('Project name', 'text', projectBar.getName(), (v) => projectBar.setName(v));
  fieldRow('Date', 'date', appState.projectDate, (v) => {
    appState.projectDate = v;
  });
  fieldRow('Author', 'text', appState.projectAuthor, (v) => {
    appState.projectAuthor = v;
  });
  fieldRow('Checked by', 'text', appState.projectCheckedBy, (v) => {
    appState.projectCheckedBy = v;
  });
  fieldRow('Company', 'text', appState.projectCompany, (v) => {
    appState.projectCompany = v;
  });

  const frameRow = document.createElement('label');
  frameRow.className = 'inspectorRow';
  const frameSpan = document.createElement('span');
  frameSpan.textContent = 'Page frame';
  const frameSelect = document.createElement('select');
  for (const opt of PAGE_FRAME_OPTIONS) {
    const option = document.createElement('option');
    option.value = opt.value;
    option.textContent = opt.label;
    frameSelect.appendChild(option);
  }
  frameSelect.value = appState.pageFrameSize;
  frameSelect.addEventListener('change', () => {
    setPageFrameSize(frameSelect.value as PageFrameSize);
    // What a sheet can show (the bill of materials) is offered once there is one.
    appState.markDirty();
  });
  frameRow.append(frameSpan, frameSelect);
  container.appendChild(frameRow);

  renderSheetExtras(container);
  renderBomSettings(container);

  // A drawing choice for the whole project: a small jump where a wire crosses another it isn't
  // connected to (ISO style).
  const jumpsRow = document.createElement('label');
  jumpsRow.className = 'inspectorRow';
  const jumpsSpan = document.createElement('span');
  jumpsSpan.textContent = 'Line jumps at crossings';
  const jumpsBox = document.createElement('input');
  jumpsBox.type = 'checkbox';
  jumpsBox.checked = appState.lineJumps;
  jumpsBox.addEventListener('change', () => {
    appState.lineJumps = jumpsBox.checked;
    redrawAllConnections();
    appState.markDirty();
  });
  jumpsRow.append(jumpsSpan, jumpsBox);
  container.appendChild(jumpsRow);

  const frameHint = document.createElement('p');
  frameHint.className = 'inspectorHint tipText';
  frameHint.textContent =
    'A sheet outline with the fields above as its title block, centered on the diagram.';
  container.appendChild(frameHint);
}

/** The revision table and the logo, which the page frame shows. */
function renderSheetExtras(container: HTMLElement): void {
  const button = (text: string, run: () => void): HTMLElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn inspectorActionBtn';
    btn.textContent = text;
    btn.addEventListener('click', run);
    return btn;
  };
  const row = (label: string, field: HTMLElement): HTMLElement => {
    const el = document.createElement('label');
    el.className = 'inspectorRow';
    const span = document.createElement('span');
    span.textContent = label;
    el.append(span, field);
    return el;
  };

  if (appState.pageFrameSize !== 'none') {
    const showLogo = document.createElement('input');
    showLogo.type = 'checkbox';
    showLogo.checked = appState.showLogo;
    showLogo.addEventListener('change', () => setLogoShown(showLogo.checked));
    container.append(row('Show logo', showLogo));
    if (appState.showLogo) {
      const logo = document.createElement('select');
      const picture = appState.logo;
      const mine = ownLogo();
      logo.append(new Option('PneuGineer', ''));
      if (mine) logo.append(new Option('Your own', mine));
      // One that came with the file, or that new projects aren't to have.
      if (picture && picture !== mine) logo.append(new Option('This project’s', picture));
      logo.value = picture ?? '';
      logo.addEventListener('change', () => setLogo(logo.value || undefined));
      container.append(
        row('Logo', logo),
        button('Choose logo…', () => void chooseLogo()),
      );
      if (picture) {
        const keep = document.createElement('input');
        keep.type = 'checkbox';
        keep.checked = picture === mine;
        keep.addEventListener('change', () => {
          keepOwnLogo(keep.checked ? picture : undefined);
          appState.markDirty();
        });
        container.append(row('Use logo for new projects', keep));
      }
    }

    const show = document.createElement('input');
    show.type = 'checkbox';
    show.checked = appState.revisions.show;
    show.addEventListener('change', () => {
      appState.revisions.show = show.checked;
      appState.markDirty();
    });
    container.append(row('Show revision table', show));
  }
  container.append(button('Revisions…', openRevisionsWindow));
}

/** What the bar under the canvas used to say - now shown in the inspector while tips are on. */
const CANVAS_TIPS: Array<[string, string]> = [
  ['', 'Drag components from the library onto the canvas.'],
  ['Pan:', 'middle-drag, or Alt + drag.'],
  ['Zoom:', 'scroll.'],
  ['Select:', 'drag on empty canvas.'],
  ['Rotate:', 'R, also while dragging.'],
];

/** Pinned to the bottom of the panel, below whatever else is showing. It's help rather than a
 * setting, so it renders unconditionally - the one thing here that's always available no matter
 * what (or how much) is selected. */
function renderTipsSection(container: HTMLElement): void {
  const section = document.createElement('div');
  section.className = 'inspectorTips';

  const heading = document.createElement('div');
  heading.className = 'inspectorSectionHeading';
  heading.textContent = 'Help';
  section.appendChild(heading);

  // The canvas shortcuts, while tips are on (the toolbar's lightbulb).
  const tips = document.createElement('ul');
  tips.className = 'inspectorTipList tipText';
  for (const [key, text] of CANVAS_TIPS) {
    const item = document.createElement('li');
    if (key) {
      const k = document.createElement('b');
      k.textContent = key;
      item.append(k, document.createTextNode(` ${text}`));
    } else item.textContent = text;
    tips.appendChild(item);
  }
  section.appendChild(tips);

  const guideBtn = document.createElement('button');
  guideBtn.className = 'btn inspectorTipsBtn';
  guideBtn.type = 'button';
  guideBtn.append(createIcon('info'), document.createTextNode('Component guide'));
  guideBtn.addEventListener('click', () => openComponentGuide());
  section.appendChild(guideBtn);

  const btn = document.createElement('button');
  btn.className = 'btn inspectorTipsBtn';
  btn.type = 'button';
  btn.append(createIcon('tips'), document.createTextNode('Tips & shortcuts'));
  btn.addEventListener('click', () => openTipsDialog());
  section.appendChild(btn);

  const termsBtn = document.createElement('button');
  termsBtn.className = 'btn inspectorTipsBtn';
  termsBtn.type = 'button';
  termsBtn.append(createIcon('document'), document.createTextNode('Terms of use'));
  termsBtn.addEventListener('click', () => openTermsDialog());
  section.appendChild(termsBtn);

  // In the browser: where the desktop app is (the latest GitHub release).
  if (!desktopBridge()) {
    const desktop = document.createElement('a');
    desktop.className = 'btn inspectorTipsBtn';
    desktop.href = DESKTOP_DOWNLOAD_URL;
    desktop.target = '_blank';
    desktop.rel = 'noopener';
    desktop.title = 'Windows installer and Linux Flatpak, on GitHub';
    desktop.append(createIcon('download'), document.createTextNode('Desktop app'));
    section.appendChild(desktop);
  }

  container.appendChild(section);
}

/** The desktop app's downloads: the latest release on GitHub (.github/workflows/desktop.yml). */
const DESKTOP_DOWNLOAD_URL = 'https://github.com/bibbi88/PneuGineer/releases/latest';

const ALIGN_BUTTONS: Array<{ icon: IconName; label: string; mode: AlignMode }> = [
  { icon: 'alignLeft', label: 'Align left edges', mode: 'left' },
  { icon: 'alignCenter', label: 'Align centers in a column', mode: 'center' },
  { icon: 'alignRight', label: 'Align right edges', mode: 'right' },
  { icon: 'alignTop', label: 'Align top edges', mode: 'top' },
  { icon: 'alignMiddle', label: 'Align centers in a row', mode: 'middle' },
  { icon: 'alignBottom', label: 'Align bottom edges', mode: 'bottom' },
];

const DISTRIBUTE_BUTTONS: Array<{ icon: IconName; label: string; axis: DistributeAxis }> = [
  { icon: 'distributeH', label: 'Space evenly left to right', axis: 'horizontal' },
  { icon: 'distributeV', label: 'Space evenly top to bottom', axis: 'vertical' },
];

/** Shown while several components are selected: line them up, or space them evenly (that one
 * needs three, so there's something between the outer two to move). Disabled while the
 * simulation runs, like every other edit. */
function renderAlignSection(container: HTMLElement, selected: Component[]): void {
  const heading = document.createElement('div');
  heading.className = 'inspectorSectionHeading';
  heading.textContent = 'Align';
  container.appendChild(heading);

  const editable = canEdit(appState.mode);
  const row = document.createElement('div');
  row.className = 'inspectorAlignRow';
  for (const { icon, label, mode } of ALIGN_BUTTONS) {
    const btn = iconButton(icon, label, () => alignComponents(getSelectedComponents(), mode));
    btn.disabled = !editable;
    row.appendChild(btn);
  }
  for (const { icon, label, axis } of DISTRIBUTE_BUTTONS) {
    const btn = iconButton(icon, label, () => distributeComponents(getSelectedComponents(), axis));
    btn.disabled = !editable || selected.length < 3;
    if (selected.length < 3) btn.title = `${label} (select three or more)`;
    row.appendChild(btn);
  }
  container.appendChild(row);
}

export function renderInspector(container: HTMLElement, projectBar: ProjectBarRefs): void {
  // Split from refresh() so the tips section below can always be appended last, whichever of
  // this function's several early exits the body took.
  function renderBody(): void {
    const selected = getSelectedComponents();
    if (selected.length !== 1) {
      // Project info and the grid are workspace-wide settings, not component ones - but they
      // only get their own section here while nothing is selected, so they don't compete for
      // space with (or look like part of) whatever's actually being edited.
      const hose = appState.connections.find((c) => c.id === appState.selectedConnectionId);
      if (hose && isHose(hose)) {
        renderHoseSection(container, hose, markDirtyInPlace);
        return;
      }
      if (selected.length === 0) {
        renderDocumentListSection(container);
        renderProjectInfoSection(container, projectBar);
      } else {
        renderAlignSection(container, selected);
      }

      const hint = document.createElement('p');
      hint.className = 'inspectorHint tipText';
      hint.textContent =
        selected.length === 0
          ? 'Select a component to edit its properties.'
          : 'Select a single component to edit its properties.';
      container.appendChild(hint);
      return;
    }
    const comp = selected[0] as Component;
    renderComponent(comp);
    if (hasPart(comp)) renderPartSection(container, comp, markDirtyInPlace);
  }

  function renderComponent(comp: Component): void {
    const snap = comp.snapshot() as Record<string, unknown>;

    renderAboutButton(container, comp);

    const showsNameSection = !NO_NAME_SECTION.has(comp.type);
    if (showsNameSection) renderNameSection(container, comp, snap);

    const fields = INSPECTOR_FIELDS[comp.type];
    const ratable = hasFlowRating(comp.type);
    if (!fields || fields.length === 0) {
      if (ratable) renderFlowRatingField(container, comp, refresh);
      else if (!showsNameSection) {
        const hint = document.createElement('p');
        hint.className = 'inspectorHint tipText';
        hint.textContent = 'This component has nothing to configure here.';
        container.appendChild(hint);
      }
      return;
    }

    for (const field of fields) {
      if (field.kind === 'sensorList') renderSensorListField(container, comp, field, snap, refresh);
      else if (field.kind === 'actuatorMode') renderActuatorModeField(container, comp, field);
      else if (field.kind === 'sensorKeySelect')
        renderSensorKeySelectField(container, comp, field, snap, refresh);
      else if (field.kind === 'relabel') renderRelabelField(container, comp, field, refresh);
      else if (field.kind === 'cylinderMode') renderCylinderModeField(container, comp, refresh);
      else if (field.kind === 'silencer') renderSilencerField(container, comp, field, snap);
      else if (field.kind === 'checkbox') renderCheckboxField(container, comp, field, snap);
      else if (field.kind === 'checkboxRow') renderCheckboxRowField(container, comp, field, snap);
      else if (field.kind === 'action') renderActionField(container, comp, field);
      else if (field.kind === 'valveConfigurator') renderValveConfigurator(container, comp);
      else if (field.kind === 'cylinderDims') renderCylinderDimsField(container, comp, snap);
      else if (field.kind === 'cylinderLosses')
        renderCylinderLossesField(container, comp, snap, refresh);
      else if (field.kind === 'readonlyText') renderReadonlyTextField(container, comp, field, snap);
      else if (field.kind === 'select') renderSelectField(container, comp, field, snap);
      else if (field.kind === 'multilineText')
        renderMultilineTextField(container, comp, field, snap);
      else renderNumberOrTextField(container, comp, field, snap);
    }
    if (ratable) renderFlowRatingField(container, comp, refresh);
  }

  // For fields that already show what they were set to: the panel stays as it is, so Tab goes on
  // to the next field rather than being lost with the old ones.
  let inPlace = false;
  function markDirtyInPlace(): void {
    inPlace = true;
    try {
      appState.markDirty();
    } finally {
      inPlace = false;
    }
  }

  function refresh(): void {
    if (inPlace) return;
    container.replaceChildren();
    renderBody();
    renderTipsSection(container);
  }

  onSelectionChange(refresh);
  // The documents list (when shown here) follows switching, renaming and the settings.
  onDocumentsChange(refresh);
  onSettingsChange(refresh);
  // The Align buttons are only usable while editing.
  appState.onModeChange(refresh);
  // Also catches edits that don't go through this panel's own fields, e.g. saving a PLC's
  // program from its graphical editor dialog - that only calls appState.markDirty(), so its
  // read-only program preview here needs the general change notification to pick it up.
  appState.onChange(refresh);
  refresh();
}
