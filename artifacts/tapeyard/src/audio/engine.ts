import workletUrl from './tape-worklet.js?url';
import { defaults, sanitizeSettings, type Settings } from './settings';
import { Stereo } from './modules/stereo';
import { Saturation } from './modules/saturation';
import { Motion } from './modules/motion';
import { Response } from './modules/response';
import { NoiseReduction } from './modules/nr';
import { PrintThrough } from './modules/print';
import { Dub } from './modules/dub';
import { Noise } from './modules/noise';
import { Damage } from './modules/damage';
import { Mechanism } from './modules/mechanism';
import { Transport } from './modules/transport';
import { Room } from './modules/room';
import type { DSPModule } from './modules/base';

const initialized=new WeakSet<BaseAudioContext>();
async function initialize(c:BaseAudioContext){
  if(initialized.has(c))return;
  if(!c.audioWorklet)throw Error('This browser does not support AudioWorklet. Use a current browser over HTTPS.');
  await c.audioWorklet.addModule(workletUrl);initialized.add(c);
}
const db=(value:number)=>10**(value/20);
function gapFor(s:Settings){return !s.modules.transport.bypass&&s.modules.transport.params.flip?s.modules.transport.params.gap:0;}
interface Graph {
  sources:AudioBufferSourceNode[]; modules:DSPModule[]; analyser:AnalyserNode;
  dryMeter:AnalyserNode;wetMeter:AnalyserNode; dry:GainNode;wet:GainNode; dryMix:GainNode;wetMix:GainNode;
  level:GainNode; ghost:GainNode; duration:number; start:number;dispose:()=>void;
}
async function createGraph(c:BaseAudioContext,buffer:AudioBuffer,s:Settings,offset:number,offline:boolean):Promise<Graph>{
  await initialize(c);
  const start=c.currentTime+(offline?0:.025),gap=gapFor(s),duration=buffer.duration+gap,mid=buffer.duration/2;
  const extra={start:start-c.currentTime,offset,duration};
  const modules:DSPModule[]=[new Stereo(c,s),new Saturation(c,s),new Motion(c,s,{motionStart:start,motionOffset:offset}),new Response(c,s),new NoiseReduction(c,s),new PrintThrough(c,s),new Dub(c,s),new Noise(c,s),new Mechanism(c,s,extra),new Damage(c,s),new Transport(c,s,extra),new Room(c,s)];
  const input=c.createGain(),dryMix=c.createGain(),wetMix=c.createGain(),dry=c.createGain(),wet=c.createGain(),level=c.createGain(),ghost=c.createGain();
  const analyser=c.createAnalyser(),dryMeter=c.createAnalyser(),wetMeter=c.createAnalyser();
  for(const meter of [analyser,dryMeter,wetMeter])meter.fftSize=2048;
  const ceiling=c.createWaveShaper(),curve=new Float32Array(65537);
  for(let i=0;i<curve.length;i++)curve[i]=Math.max(-.998,Math.min(.998,i/(curve.length-1)*2-1));
  ceiling.curve=curve;
  input.connect(modules[0].input);modules.forEach((m,i)=>m.output.connect(modules[i+1]?.input||wetMix));
  input.connect(dryMix);dryMix.connect(level);wetMix.connect(level);level.connect(wetMeter).connect(wet);
  input.connect(dryMeter).connect(dry);
  dry.connect(analyser);wet.connect(analyser);analyser.connect(ceiling).connect(c.destination);
  dry.gain.value=0;wet.gain.value=1;dryMix.gain.value=1-s.mix/100;wetMix.gain.value=s.mix/100;level.gain.value=db(s.output);
  const printIndex=modules.findIndex(m=>m.id==='print');
  ghost.gain.value=s.modules.print.bypass?0:s.modules.print.params.level/100*.045*s.age/100;
  ghost.connect(modules[printIndex].input);
  const sources:AudioBufferSourceNode[]=[];
  function source(at:number,from:number,length:number,destination:AudioNode){
    if(length<=0||from>=buffer.duration)return;
    const node=c.createBufferSource();node.buffer=buffer;node.connect(destination);
    node.start(at,Math.max(0,from),Math.min(length,buffer.duration-from));sources.push(node);
  }
  // Split sources around the side change; this inserts real silence without
  // discarding any of the source recording, in preview and offline export.
  const segments:{at:number;from:number;length:number}[]=[];
  if(!gap)segments.push({at:Math.max(offset,0),from:Math.max(offset,0),length:buffer.duration-offset});
  else{
    if(offset<mid)segments.push({at:offset,from:offset,length:mid-offset});
    const at=Math.max(offset,mid+gap);
    if(at<duration)segments.push({at,from:at-gap,length:duration-at});
  }
  for(const part of segments){
    source(start+part.at-offset,part.from,part.length,input);
    // A synchronized look-ahead original is a practical pre-echo approximation.
    // It enters before print-through and all dub generations.
    const advance=s.modules.print.params.delay;
    source(start+part.at-offset,part.from+advance,part.length,ghost);
  }
  return {sources,modules,analyser,dryMeter,wetMeter,dry,wet,dryMix,wetMix,level,ghost,duration,start,
    dispose(){for(const n of sources){n.onended=null;try{n.stop();}catch{/* already ended */}n.disconnect();n.buffer=null;}modules.forEach(m=>m.dispose());for(const n of [input,dryMix,wetMix,dry,wet,level,ghost,analyser,dryMeter,wetMeter,ceiling])n.disconnect();}};
}

export class TapeEngine {
  buffer:AudioBuffer|null=null;
  analyser:AnalyserNode|null=null;
  playing=false;loop=false;original=false;
  onended:(()=>void)|null=null;
  private context:AudioContext|null=null;
  private graph:Graph|null=null;
  private settings=defaults();
  private offset=0;
  private timer:ReturnType<typeof setInterval>|null=null;
  private operation=0;
  private matched=1;
  get position(){return this.playing&&this.graph&&this.context?Math.min(this.graph.duration,this.offset+Math.max(0,this.context.currentTime-this.graph.start)):this.offset;}
  get duration(){return this.buffer?this.buffer.duration+gapFor(this.settings):0;}
  async load(file:File){
    this.pause();
    if(file.size>350*1024*1024)throw Error('This file is too large. Choose an audio file under 350 MB.');
    const c=new OfflineAudioContext(2,1,44100);
    let b:AudioBuffer;
    try{b=await c.decodeAudioData(await file.arrayBuffer());}
    catch{throw Error('Your browser could not decode this file. Try converting it to WAV. WAV, MP3, FLAC, AIFF, M4A and OGG support depends on your browser.');}
    if(b.duration>900)throw Error('Tracks must be 15 minutes or shorter.');
    if(!b.length)throw Error('The audio file is empty.');
    this.buffer=b;this.offset=0;return b;
  }
  async demo(){
    this.pause();
    const c=new OfflineAudioContext(2,1,44100),b=c.createBuffer(2,44100*16,44100);
    const chords=[[130.81,164.81,196],[110,130.81,164.81],[146.83,174.61,220],[98,123.47,146.83]];
    for(let i=0;i<b.length;i++){
      const t=i/b.sampleRate,notes=chords[Math.floor(t/4)%4],beat=t%.5;
      let v=0;
      for(const f of notes)v+=Math.sin(2*Math.PI*f*t)*.045*(.5+.5*Math.exp(-(t%2)*2));
      v+=Math.sin(2*Math.PI*notes[Math.floor(t*2)%3]*2*t)*Math.exp(-beat*7)*.09;
      v+=Math.sin(2*Math.PI*52*t)*Math.exp(-beat*22)*.13;
      const fade=Math.min(1,t*3,(16-t)*3);
      b.getChannelData(0)[i]=v*fade;b.getChannelData(1)[i]=(v+.01*Math.sin(2*Math.PI*notes[1]*t))*fade;
    }
    this.buffer=b;this.offset=0;return b;
  }
  async play(settings:Settings){
    if(!this.buffer||this.playing)return;
    this.playing=true;
    const token=++this.operation;
    this.settings=sanitizeSettings(settings);
    let graph:Graph;
    try{
      if(!this.context)this.context=new AudioContext({sampleRate:44100});
      await this.context.resume();
      if(token!==this.operation)return;
      if(this.offset>=this.duration-.01)this.offset=0;
      graph=await createGraph(this.context,this.buffer,this.settings,this.offset,false);
    }catch(error){this.playing=false;throw error;}
    if(token!==this.operation){graph.dispose();return;}
    this.graph=graph;this.analyser=graph.analyser;this.playing=true;this.matched=1;
    // Edits can arrive while addModule/createGraph is awaiting initialization.
    // Apply the newest live values rather than leaving the graph's snapshot.
    this.update(this.settings);this.setOriginal(this.original);
    const dryData=new Float32Array(graph.dryMeter.fftSize),wetData=new Float32Array(graph.wetMeter.fftSize);
    this.timer=setInterval(()=>{
      if(!this.playing||!this.graph)return;
      graph.dryMeter.getFloatTimeDomainData(dryData);graph.wetMeter.getFloatTimeDomainData(wetData);
      let d=0,w=0;
      for(let i=0;i<dryData.length;i++){d+=dryData[i]*dryData[i];w+=wetData[i]*wetData[i];}
      if(d>1e-6&&w>1e-6){const target=Math.max(.25,Math.min(4,Math.sqrt(w/d)));this.matched+=(target-this.matched)*.08;}
      graph.dry.gain.setTargetAtTime(this.original?this.matched:0,this.context!.currentTime,.05);
      if(this.position>=graph.duration-.01){
        this.pause();this.offset=0;
        if(this.loop)void this.play(this.settings).catch(()=>this.onended?.());else this.onended?.();
      }
    },60);
  }
  pause(){
    this.operation++;
    if(this.playing&&this.graph)this.offset=this.position;
    this.playing=false;
    if(this.timer)clearInterval(this.timer);this.timer=null;
    this.graph?.dispose();this.graph=null;this.analyser=null;
    if(this.context?.state==='running')void this.context.suspend();
  }
  async seek(seconds:number,settings:Settings){
    const active=this.playing;this.pause();this.settings=sanitizeSettings(settings);
    this.offset=Math.max(0,Math.min(this.duration,seconds));
    if(active)await this.play(settings);
  }
  update(settings:Settings){
    const next=sanitizeSettings(settings),gapChanged=gapFor(next)!==gapFor(this.settings);
    this.settings=next;
    if(!this.graph||!this.context)return;
    if(gapChanged){const position=this.position;void this.seek(position,next).catch(()=>this.onended?.());return;}
    this.graph.modules.forEach(m=>m.update(next));
    const t=this.context.currentTime;
    this.graph.dryMix.gain.setTargetAtTime(1-next.mix/100,t,.015);
    this.graph.wetMix.gain.setTargetAtTime(next.mix/100,t,.015);
    this.graph.level.gain.setTargetAtTime(db(next.output),t,.015);
    this.graph.ghost.gain.setTargetAtTime(next.modules.print.bypass?0:next.modules.print.params.level/100*.045*next.age/100,t,.015);
  }
  setOriginal(value:boolean){
    this.original=value;
    if(!this.graph||!this.context)return;
    this.graph.dry.gain.setTargetAtTime(value?this.matched:0,this.context.currentTime,.015);
    this.graph.wet.gain.setTargetAtTime(value?0:1,this.context.currentTime,.015);
  }
  async render(settings:Settings,onProgress:(p:number)=>void){
    if(!this.buffer)throw Error('Choose an audio file first.');
    this.pause();const s=sanitizeSettings(settings),length=Math.ceil((this.buffer.duration+gapFor(s))*this.buffer.sampleRate);
    const c=new OfflineAudioContext(2,length,this.buffer.sampleRate);
    const graph=await createGraph(c,this.buffer,s,0,true);
    const duration=length/c.sampleRate,step=Math.max(.5,duration/30);
    for(let t=step;t<duration-.01;t+=step)void c.suspend(t).then(()=>{onProgress(c.currentTime/duration);return c.resume();});
    try{onProgress(0);const b=await c.startRendering();onProgress(1);return b;}finally{graph.dispose();}
  }
  dispose(){this.pause();if(this.context)void this.context.close();this.context=null;this.buffer=null;}
}
