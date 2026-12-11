export interface Settings {
  motionVersion: 2;
  age: number; tape: 'I' | 'II' | 'IV'; deck: 'boombox' | 'mid' | 'reference' | 'portable';
  noiseReduction: 'off' | 'B'; hxPro: boolean; seed: number; lockSeed: boolean; mix: number; output: number;
  modules: Record<string, { bypass: boolean; params: Record<string, number> }>;
}
const control = (key: string, label: string, min: number, max: number, value: number, unit: string, tip: string, step = 1) => ({ key, label, min, max, value, unit, tip, step });
export const moduleDefinitions = [
  { id: 'stereo', name: 'Stereo & crosstalk', description: 'The imperfect separation of a cassette recording.', controls: [
    control('width','Width',0,150,90,'%','Changes the stereo spread.'),
    control('mono','Mono sum',0,100,0,'%','Blends both channels toward mono; 100% sums the output completely to mono.'),
    control('crosstalk','Crosstalk',0,30,4,'%','Bleeds a little of each channel into the other.')] },
  { id: 'saturation', name: 'Saturation & compression', description: 'Push the tape into warm, rounded peaks.', controls: [
    control('record','Record level',-12,18,9,'dB','How hard the input drives the tape.'),
    control('bias','Bias',-6,6,0,'dB','Shifts treble response and distortion.'),
    control('compression','Compression',0,100,35,'%','Softens transients like overloaded tape.')] },
  { id: 'motion', name: 'Wow & flutter', description: 'Unsteady motors and a wandering tape path.', controls: [
    control('amount','Wow / Flutter Amount',0,100,65,'','Creative amount, not a physical percentage. Squared mapping: maximum nominal wow 3% and flutter 1% peak speed deviation, scaled by Age and deck grade.',.1),
    control('wow','Wow rate',.1,5.9,.7,'Hz','Speed of slow pitch variation, not its strength. Use Amount to increase the movement.',.1),
    control('flutter','Flutter rate',6,60,12,'Hz','Speed of faster pitch variation, not its strength. Use Amount to increase the movement.',.5),
    control('drift','Slow drift',0,100,20,'%','Relative drift contribution: bounded seeded motor wander, up to one tenth of the wow component.'),
    control('scrape','Scrape flutter',0,100,8,'%','Relative scrape contribution: 83 Hz modulation, up to one tenth of the flutter component.')] },
  { id: 'response', name: 'Tape response & azimuth', description: 'Head bump, softened highs and head alignment.', controls: [
    control('bump','Head bump',0,8,2,'dB','Low-frequency resonance of the playback head.',.1),
    control('loss','High-frequency loss',0,100,25,'%','Rolls off the top end.'),
    control('azimuth','Azimuth',-6,6,0,'arcmin','Head misalignment darkens highs and offsets left/right timing.',.1)] },
  { id: 'nr', name: 'Noise reduction', description: 'Cassette noise-reduction playback approximations, not licensed emulations.', controls: [
    control('error','Level error',-3,3,0,'dB','Positive is brighter and hissier; negative is duller.',.1)] },
  { id: 'print', name: 'Print-through', description: 'Faint pre-echo and post-echo carried into each dub.', controls: [
    control('level','Print-through',0,100,9,'%','Quiet copies before and after the signal.'),
    control('delay','Layer spacing',.15,2,.7,'s','Time between tape-layer echoes.',.05)] },
  { id: 'dub', name: 'Dub generations', description: 'A copy of a copy: accumulated noise, wobble and treble loss.', controls: [
    control('passes','Copy passes',1,3,1,'','Number of cassette generations.')] },
  { id: 'noise', name: 'Hiss & asperity', description: 'Continuous tape noise with subtle signal dependence.', controls: [
    control('hiss','Hiss',-80,-20,-46,'dB','Continuous, tape-type-dependent noise.'),
    control('asperity','Asperity rumble',0,100,12,'%','Low-frequency noise from tape surface irregularities.')] },
  { id: 'damage', name: 'Dropouts & worn tape', description: 'Occasional wear, creases and clustered damage.', controls: [
    control('dropouts','Dropouts',0,20,2,'/min','Short, seeded dips in level.'),
    control('worn','Worn tape',0,100,0,'%','Adds squeal, treble loss and clustered dropouts. Real sticky-shed binder breakdown mostly affects reel-to-reel and videotape; blank consumer cassettes were mostly immune.'),
    control('chewed','Chewed / stretched',0,100,0,'%','Occasional pitch sags and warbles from creased tape.')] },
  { id: 'mechanism', name: 'Mechanism noise', description: 'Motor hum, transport rumble and mechanical clicks.', controls: [
    control('hum','Motor hum',0,100,8,'%','A quiet 60 Hz motor and its harmonics.'),
    control('rumble','Transport rumble',0,100,10,'%','Low, uneven mechanical noise.'),
    control('click','Transport clicks',0,1,0,'','Level of mechanical clicks at the start and end of the track. Restart playback from the beginning to hear the start click; this does not add continuous clicks.',.01)] },
  { id: 'transport', name: 'Tape start, stop & side flip', description: 'The physical gestures of cassette playback.', controls: [
    control('start','Start slide',0,1,0,'','Pitch rises as the motor comes up to speed.'),
    control('stop','Stop slide',0,1,0,'','Pitch falls as the motor slows down.'),
    control('flip','Side flip',0,1,0,'','Inserts a silent side-change gap with clicks at the midpoint.'),
    control('gap','Side-change gap',1,6,3,'s','Silence while turning the tape over.',.5)] },
  { id: 'room', name: 'Room & output protection', description: 'A little space and a final safety ceiling.', controls: [
    control('reverb','Light room',0,30,0,'%','Subtle short-room reflections.'),
    control('limiter','Output limiter',0,1,1,'','Limits peaks before a final digital safety ceiling.')] },
];
export function defaults(): Settings {
  return { motionVersion: 2, age: 50, tape: 'I', deck: 'boombox', noiseReduction: 'off', hxPro: false, seed: 1985, lockSeed: true, mix: 100, output: 0,
    modules: Object.fromEntries(moduleDefinitions.map(m => [m.id, { bypass: false, params: Object.fromEntries(m.controls.map(c => [c.key,c.value])) }])) };
}
export function sanitizeSettings(input: unknown): Settings {
  const d = defaults();
  if (!input || typeof input !== 'object') return d;
  const s = input as Record<string, unknown>;
  if (s.motionVersion !== undefined && s.motionVersion !== 1 && s.motionVersion !== 2)
    throw Error('This preset uses an unsupported wow/flutter settings version.');
  const bounded = (v: unknown, min: number, max: number, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max,v)) : fallback;
  d.age = bounded(s.age,0,100,d.age); d.mix = bounded(s.mix,0,100,d.mix); d.output = bounded(s.output,-24,24,0);
  d.seed = Math.floor(bounded(s.seed,1,4294967295,1985)); d.lockSeed = typeof s.lockSeed === 'boolean' ? s.lockSeed : true;
  if (['I','II','IV'].includes(String(s.tape))) d.tape = s.tape as Settings['tape'];
  if (['boombox','mid','reference','portable'].includes(String(s.deck))) d.deck = s.deck as Settings['deck'];
  if (['off','B'].includes(String(s.noiseReduction))) d.noiseReduction = s.noiseReduction as Settings['noiseReduction'];
  d.hxPro = typeof s.hxPro === 'boolean' ? s.hxPro : false;
  if (s.modules && typeof s.modules === 'object') for (const m of moduleDefinitions) {
    const state = (s.modules as Record<string, Settings['modules'][string]>)[m.id];
    if (!state || typeof state !== 'object') continue;
    d.modules[m.id].bypass = state.bypass === true;
    for (const c of m.controls) d.modules[m.id].params[c.key] = bounded(state.params?.[c.key],c.min,c.max,c.value);
  }
  const oldMotion = (s.modules as Record<string, Settings['modules'][string]> | undefined)?.motion;
  if (s.motionVersion === 1 || (s.motionVersion === undefined && typeof oldMotion?.params?.amount !== 'number')) {
    const depth = bounded(oldMotion?.params?.depth, 0, 1, .2);
    // Deliberate retuning, not old-sound compatibility: old 0.20 -> Amount 65.
    d.modules.motion.params.amount = Math.min(100, 65 * Math.sqrt(depth / .2));
  }
  return d;
}
function preset(id: string, name: string, era: string, changes: Partial<Settings>, mods: Record<string, Record<string,number>> = {}) {
  const s: Settings = { ...defaults(), ...changes };
  for (const [id,p] of Object.entries(mods)) Object.assign(s.modules[id].params,p);
  return {id,name,era,settings:s};
}
export const factoryPresets = [
  preset('boombox','Boombox Dub 1985','1985',{age:58}),
  preset('pocket','Pocket Player Mixtape','1992',{deck:'portable',age:65},{motion:{amount:75},noise:{hiss:-42}}),
  preset('car','Car Deck, Chewed','1988',{age:76,deck:'mid'},{damage:{chewed:65,dropouts:9},motion:{amount:80}}),
  preset('chrome','Chrome-Tape Demo','1994',{age:32,tape:'II',deck:'mid',noiseReduction:'B'},{motion:{amount:35},noise:{hiss:-57}}),
  preset('basement','Basement 4-Track','1989',{age:62,tape:'II'},{motion:{amount:70},dub:{passes:3},saturation:{record:13}}),
  preset('thrift','Thrift-Store Find, Sticky and Worn','1981',{age:88},{motion:{amount:90},damage:{worn:68,chewed:30,dropouts:13},noise:{hiss:-36}}),
  preset('radio','Radio-Recorded Mixtape','1991',{age:59,deck:'mid'},{motion:{amount:60},print:{level:30,delay:.28},stereo:{width:65},response:{loss:52}}),
  preset('clean','Barely Played Clean Tape','1998',{age:14,tape:'IV',deck:'reference',noiseReduction:'B',hxPro:true},{noise:{hiss:-67},motion:{amount:20},damage:{dropouts:0}}),
];
