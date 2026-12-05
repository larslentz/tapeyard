const USES = [
  {
    title: 'Create found-tape material.',
    description: 'Run your demos, stems, and recordings through Tapeyard to get warm, wobbly source audio you can bring into your own DAW to chop, loop, or layer.',
  },
  {
    title: 'Age your field recordings.',
    description: 'Turn rain, street, or night recordings into hissy, drifting loops that sound like they were captured on a handheld recorder years ago.',
  },
  {
    title: 'Build lo-fi texture beds.',
    description: 'Age ambient pads, drones, or field recordings into hissy, wobbly loops to layer under other music.',
  },
  {
    title: 'Give old demos a second life.',
    description: 'Take unfinished tracks and half-forgotten ideas, dub them to "tape," and see what the wear brings out.',
  },
  {
    title: 'Release a "found cassette" edition.',
    description: 'Make an aged version of a piano or ambient piece as a stylistic release or a companion to the original. Add a handwritten J-card from the label generator to match.',
  },
  {
    title: 'Build a mixtape.',
    description: 'Give a set of tracks the same preset so they sound like one dubbed tape, with the same deck, tape type, and wear throughout.',
  },
  {
    title: 'Create cover art to match.',
    description: 'Use the J-card generator to make a handwritten cassette label showing the preset and era, for a release or a playlist.',
  },
  {
    title: 'Prepare for a cassette release.',
    description: 'Preview how a master might sound on cassette before you decide on a physical or digital tape release.',
  },
  {
    title: 'Add period sound to film, video, and games.',
    description: 'Create diegetic audio for a car deck, a boombox, or a tape in a drawer, with a deck grade and condition that match your scene.',
  },
  {
    title: 'Make "found footage" soundtracks.',
    description: 'Create audio that feels recovered from an old tape, such as an answering machine message, a home recording, or a lost demo, for film or games.',
  },
  {
    title: 'Test your mix on tape.',
    description: 'Hear how a track holds up on a cheap deck or a car stereo, with the treble loss, compression, and wobble that come with it.',
  },
  {
    title: 'Learn how tape shapes sound.',
    description: 'Switch between Type I, II, and IV, compare Dolby B and C, or try a cheap boombox against a reference deck, and hear how each choice changes a recording.',
  },
  {
    title: 'Make a time capsule.',
    description: 'Age a voice memo or a family recording for sentiment. Use only voices you have permission to use.',
  },
];

export function SuggestedUses() {
  return (
    <div className="space-y-4 text-[13px] leading-relaxed text-muted-foreground">
      <p className="font-bold text-[hsl(var(--l-primary))]">Tapeyard turns your own audio into material that sounds like it came off a cassette found in a box at a yard sale. Here are some ways to use it.</p>
      {USES.map(({ title, description }) => (
        <div key={title}>
          <h3 className="font-semibold text-foreground">{title}</h3>
          <p>{description}</p>
        </div>
      ))}
      <div>
        <h3 className="font-semibold text-foreground">A note on source material.</h3>
        <p>Source note: good sources include your own recordings, tracks you've composed or performed, public-domain or CC0 audio, and music you've licensed for this use. If you use AI-generated music, check the generator's terms for commercial use, and note that purely AI-generated audio may not be protected by copyright.</p>
      </div>
      <p>Tapeyard processes audio on your device and doesn't grant any rights to it. Only upload audio you have permission to use.</p>
    </div>
  );
}
