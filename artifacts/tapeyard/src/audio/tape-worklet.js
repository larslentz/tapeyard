// Kept standalone because this file is loaded as an AudioWorklet URL asset.
// UI parity with src/audio/motion.ts is enforced by calibration tests.
function motionTargets(p, age, deck) {
  const x=Math.max(0,Math.min(100,p.amount??65))/100;
  const scale=Math.max(0,Math.min(100,age))/100*({reference:.3,mid:.7,boombox:1.1,portable:1.6}[deck]/1.6);
  return {wowPercent:3*x*x*scale,flutterPercent:x*x*scale,wowRate:p.wow,flutterRate:p.flutter,
    drift:p.drift/100,scrape:p.scrape/100};
}

/**
 * Calibrated motion integrates READ-HEAD SPEED, not delay amplitude.
 * A sinusoid with depth d% contributes exactly (d/100)*sin(phase) to
 * fractional speed. Stable delay excursion is d/100/(2*pi*f) seconds.
 * Summing is linear, with no normalization or waveform clipping.
 */
class MotionDSP {
  constructor(rate, size, targets, seed=1985) {
    this.rate=rate;this.size=size;this.slew=1-Math.exp(-1/(rate*.02));
    this.target={};this.value={};this.phases=[0,0,0,0,0];
    this.delay=.075;this.speed=1;this.guardFrames=0;
    this.set(targets);Object.assign(this.value,this.target);
    this.setSeed(seed);this.start(0);
  }
  set(t) {
    const finite=(v,min,max,fallback=0)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
    const wowRate=finite(t.wowRate,0,5.9),flutterRate=finite(t.flutterRate,0,60);
    const wow=wowRate>=.1?finite(t.wowPercent,0,3)/100:0;
    const flutter=flutterRate>=6?finite(t.flutterPercent,0,1)/100:0;
    this.target={wow,flutter,wowRate,flutterRate,
      drift:wow*.1*finite(t.drift,0,1),scrape:flutter*.1*finite(t.scrape,0,1)};
  }
  setSeed(seed) {
    if(this.seed===seed)return;
    this.seed=seed;
    let n=(seed>>>0)||1;
    const phase=()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296*Math.PI*2;};
    const previous=this.driftPhases;
    this.driftPhases=[phase(),phase()];
    if(previous)for(let i=0;i<2;i++)this.phases[i+2]=(this.phases[i+2]+this.driftPhases[i]-previous[i]+Math.PI*2)%(Math.PI*2);
  }
  components() {
    const v=this.value;
    // The drift weights sum to one: its peak is bounded by v.drift.
    return [[v.wow,v.wowRate],[v.flutter,v.flutterRate],[v.drift*.6,.05],[v.drift*.4,.11],[v.scrape,83]];
  }
  start(seconds) {
    seconds=Number.isFinite(seconds)?Math.max(0,seconds):0;
    this.phases=this.components().map(([,f],i)=>(Math.PI*2*f*seconds+(i===2?this.driftPhases[0]:i===3?this.driftPhases[1]:0))%(Math.PI*2));
    this.delay=.075+this.components().reduce((sum,[depth,f],i)=>sum+(f>=.0001?depth*Math.cos(this.phases[i])/(Math.PI*2*f):0),0);
  }
  next() {
    const v=this.value,tau=Math.PI*2;
    for(const key of ['wow','flutter','wowRate','flutterRate','drift','scrape'])
      v[key]+=(this.target[key]-v[key])*this.slew;
    const phases=this.phases;
    const deviation=v.wow*Math.sin(phases[0])+v.flutter*Math.sin(phases[1])
      +v.drift*(.6*Math.sin(phases[2])+.4*Math.sin(phases[3]))+v.scrape*Math.sin(phases[4]);
    // A smooth directional guard prevents read-head over/underflow even with
    // adversarial rate automation. It is inactive throughout normal sweeps.
    const distance=deviation>0?this.delay-2/this.rate:(this.size-2)/this.rate-this.delay;
    const z=Math.max(0,Math.min(1,distance/.005)),guard=z*z*(3-2*z);
    if(guard<1)this.guardFrames++;
    const actual=deviation*guard;
    this.delay-=actual/this.rate;this.speed=1+actual;
    phases[0]=(phases[0]+tau*v.wowRate/this.rate)%tau;
    phases[1]=(phases[1]+tau*v.flutterRate/this.rate)%tau;
    phases[2]=(phases[2]+tau*.05/this.rate)%tau;
    phases[3]=(phases[3]+tau*.11/this.rate)%tau;
    phases[4]=(phases[4]+tau*83/this.rate)%tau;
    return this.delay;
  }
}

/* Seeded cassette DSP. Ring-buffer interpolation is used instead of changing
 * playbackRate, keeping transport position and export duration predictable. */
class TapeProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o=options.processorOptions;
    this.id=o.id;this.s=o.settings;this.frame=0;this.start=o.start||0;this.offset=o.offset||0;this.duration=o.duration||1;
    this.dead=false;this.seed=(this.s.seed+Array.from(this.id).reduce((a,c)=>a+c.charCodeAt(0)*997,0))>>>0;
    this.pos=0;this.size=2**18;this.mask=this.size-1;
    this.rings=[new Float32Array(this.size),new Float32Array(this.size)];
    this.low=[0,0];this.bass=[0,0];this.previous=[0,0];this.inLow=[0,0];this.hfEnv=[0,0];this.env=0;this.drift=0;this.target=0;this.dip=0;this.sag=0;this.cluster=0;
    this.meterFrames=0;this.drySum=0;this.wetSum=0;this.count=0;
    if(this.id==='motion'){
      this.calibratedMotion=new MotionDSP(sampleRate,this.size,motionTargets(this.s.modules.motion.params,this.s.age,this.s.deck),this.s.seed);
      this.motionStart=o.motionStart;this.motionOffset=o.motionOffset??0;this.motionStarted=false;
    }
    this.port.onmessage=e=>{if(e.data.dispose)this.dead=true;if(e.data.settings)this.s=e.data.settings;};
  }
  random(){let x=this.seed;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296;}
  delay(ch,seconds){
    const p=this.pos-Math.min(this.size-2,Math.max(0,seconds*sampleRate)),i=Math.floor(p),f=p-i;
    return this.rings[ch][i&this.mask]*(1-f)+this.rings[ch][(i+1)&this.mask]*f;
  }
  process(inputs,outputs){
    if(this.dead)return false;
    const output=outputs[0],input=inputs[0],s=this.s,p=s.modules[this.id].params,a=s.age/100;
    const tau=Math.PI*2,deck={reference:.3,mid:.7,boombox:1.1,portable:1.6}[s.deck];
    const hxPro=!s.modules.nr.bypass&&s.hxPro===true;
    // HX Pro is record-only headroom extension, independent of B-type hiss reduction.
    const nr=!s.modules.nr.bypass?({off:1,B:.46}[s.noiseReduction]??1):1;
    const error=!s.modules.nr.bypass?s.modules.nr.params.error:0;
    if(this.calibratedMotion){
      this.calibratedMotion.set(motionTargets(p,s.age,s.deck));
      this.calibratedMotion.setSeed(s.seed);
    }
    for(let i=0;i<output[0].length;i++,this.frame++,this.pos=(this.pos+1)&this.mask){
      const t=(this.frame/sampleRate)-this.start+this.offset;
      const l=input[0]?.[i]||0,r=input[1]?.[i]??l;
      const level=Math.max(Math.abs(l),Math.abs(r));this.env+=(level-this.env)*.001;
      if(this.frame%Math.max(1,Math.floor(sampleRate*.3))===0)this.target=(this.random()*2-1);
      this.drift+=(this.target-this.drift)*.00002;
      if(this.calibratedMotion){
        const clock=typeof currentTime==='number'?currentTime+i/sampleRate:this.frame/sampleRate;
        const relative=this.motionStart===undefined?t:clock-this.motionStart+this.motionOffset;
        if(relative>=-1e-9){
          if(!this.motionStarted){this.calibratedMotion.start(Math.max(0,relative));this.motionStarted=true;}
          this.calibratedMotion.next();
        }
      }
      if(this.id==='damage'){
        const rate=p.dropouts/60*(1+p.worn/100*2);
        if(this.random()<rate/sampleRate){this.dip=sampleRate*(.025+this.random()*.16);this.cluster=p.worn>0?sampleRate*.5:0;}
        if(this.cluster>0){this.cluster--;if(this.random()<.00012*p.worn/100)this.dip=sampleRate*.035;}
        if(this.random()<p.chewed/100/sampleRate*.2)this.sag=sampleRate*(.12+this.random()*.45);
      }
      for(let ch=0;ch<output.length;ch++){
        const x=ch===0?l:r;let y=x;
        this.rings[ch][this.pos]=x;
        switch(this.id){
          case 'stereo':{
            const mono=Math.max(0,Math.min(1,p.mono/100));
            const monoScale=s.modules.room?.bypass?1-mono:Math.sqrt(1-mono);
            const mid=(l+r)/2,side=(l-r)/2*(1+(p.width/100-1)*a)*monoScale;
            const width=1-p.crosstalk/100*a;
            y=mid+(ch===0?side:-side)*width;break;
          }
          case 'saturation':{
            const drive=10**(p.record/20*a),clean={I:1,II:.8,IV:.55}[s.tape];
            const amount=a*clean,comp=1+p.compression/150,norm=Math.max(1,Math.sqrt(drive));
            const hfAlpha=1-Math.exp(-tau*4500/sampleRate);
            this.inLow[ch]+=(x-this.inLow[ch])*hfAlpha;
            const inHigh=x-this.inLow[ch],hfAbs=Math.abs(inHigh);
            const envRate=hfAbs>this.hfEnv[ch]?1-Math.exp(-1/(sampleRate*.002)):1-Math.exp(-1/(sampleRate*.04));
            this.hfEnv[ch]+=(hfAbs-this.hfEnv[ch])*envRate;
            let shaped;
            if(hxPro){
              // HX Pro monitors input HF content and reduces effective bias on strong
              // treble to prevent magnetic self-erasure and extend HF headroom.
              const hx=Math.min(1,this.hfEnv[ch]*6)*a;
              const lowShaped=Math.tanh(this.inLow[ch]*drive*comp)/norm;
              const hfDrive=1+(drive-1)*(1-.65*hx);
              const hfComp=1+(p.compression/150)*(1-.65*hx);
              const highShaped=Math.tanh(inHigh*hfDrive*hfComp)/Math.max(1,Math.sqrt(hfDrive));
              shaped=lowShaped+highShaped*(1+.35*hx*clean);
            }else{
              shaped=Math.tanh(x*drive*comp)/norm;
            }
            y=x*(1-amount)+shaped*amount;
            const alpha=1-Math.exp(-tau*4000/sampleRate);
            this.low[ch]+=(y-this.low[ch])*alpha;
            y+=(y-this.low[ch])*(10**(p.bias*a/40)-1);break;
          }
          case 'motion':{
            y=this.delay(ch,this.calibratedMotion.delay);break;
          }
          case 'response':{
            const top={I:12500,II:16500,IV:20000}[s.tape];
            const hxHeadroom=hxPro?({I:2600,II:1800,IV:900}[s.tape])*a:0;
            const cutoff=Math.max(1800,Math.min(21000,21000-(21000-top+deck*1700+p.loss*95+Math.abs(p.azimuth)*850)*a+hxHeadroom));
            let sample=x;
            if(ch===1&&p.azimuth>0||ch===0&&p.azimuth<0)sample=this.delay(ch,Math.abs(p.azimuth)*.000025*a);
            this.low[ch]+=(sample-this.low[ch])*(1-Math.exp(-tau*cutoff/sampleRate));
            this.bass[ch]+=(sample-this.bass[ch])*(1-Math.exp(-tau*95/sampleRate));
            y=this.low[ch]+this.bass[ch]*(10**(p.bump*a*deck/20)-1)*.55;break;
          }
          case 'nr':{
            this.low[ch]+=(x-this.low[ch])*(1-Math.exp(-tau*2600/sampleRate));
            // Only B-type applies playback-side companding; HX Pro needs no decoder.
            const reduction=s.noiseReduction==='B'?.27:0;
            y=this.low[ch]+(x-this.low[ch])*10**(p.error*a/15)*(1-reduction*a*(1-Math.min(1,this.env*6)));break;
          }
          case 'print': y=x+this.delay(ch,p.delay)*p.level/100*.045*a;break;
          case 'dub':{
            // Extra passes follow print-through, so each generation carries echoes.
            const passes=p.passes-1;
            const delayed=this.delay(ch,.004+Math.sin(tau*.93*t)*.0004*a*passes);
            this.low[ch]+=(delayed-this.low[ch])*(1-Math.exp(-tau*Math.max(2500,18000-passes*a*5000)/sampleRate));
            y=x*(1-a*Math.min(1,passes))+this.low[ch]*a*Math.min(1,passes);
            y+=passes*a*((this.random()*2-1)*.0025+this.delay(ch,.7)*.002);
            y=Math.tanh(y*(1+passes*a*.16))/(1+passes*a*.1);break;
          }
          case 'noise':{
            const n=this.random()*2-1;
            this.low[ch]+=(n-this.low[ch])*.007;
            const tape={I:1,II:.65,IV:.4}[s.tape];
            y=x+a*(n*10**(p.hiss/20)*tape*nr*10**(error/20)*(1+Math.min(.25,this.env)) + this.low[ch]*p.asperity/100*.015);break;
          }
          case 'damage':{
            let sample=x;
            if(this.sag>0)sample=this.delay(ch,.007+.006*Math.sin(Math.PI*Math.min(1,this.sag/sampleRate/.6)))*(.98);
            const dip=this.dip>0?Math.max(.06,1-a*.96):1;
            this.low[ch]+=(sample-this.low[ch])*(1-Math.exp(-tau*(19500-p.worn*130*a)/sampleRate));
            y=this.low[ch]*dip+Math.sin(tau*(2300+Math.sin(t*.6)*170)*t)*p.worn/100*.0015*a;
            break;
          }
          case 'mechanism':{
            const n=this.random()*2-1;this.low[ch]+=(n-this.low[ch])*.003;
            y=x+a*(Math.sin(tau*60*t)*p.hum*.00003+Math.sin(tau*120*t)*p.hum*.000008+this.low[ch]*p.rumble*.00015);
            if(p.click>0&&t>=0&&t<this.duration){
              const startClick=t<.035?Math.exp(-t*180):0;
              // Place the stop transient before the endpoint so playback
              // cleanup cannot discard its onset. Both clicks are decaying bursts.
              const stopAge=t-(this.duration-.04);
              const stopClick=stopAge>=0&&stopAge<.04?Math.exp(-stopAge*180):0;
              y+=n*.22*a*p.click*(startClick+stopClick);
            }break;
          }
          case 'transport':{
            let d=0,gain=1;
            if(p.start){
              const u=Math.max(0,Math.min(1,t/.55));
              d+=.15*(1-(1-u)**2);
              if(t<.04)gain*=Math.max(0,t/.04);
            }
            if(p.stop&&t>this.duration-.7){
              const q=Math.max(0,Math.min(1,(t-(this.duration-.7))/.7));
              d+=q*q*.18;
              gain*=Math.max(0,1-q);
            }
            if(d>0||gain<1)y=this.delay(ch,d)*gain;
            if(p.flip){
              const midpoint=(this.duration-p.gap)/2;
              if(t>=midpoint&&t<midpoint+p.gap)y=0;
              const edge=Math.min(Math.abs(t-midpoint),Math.abs(t-midpoint-p.gap));
              if(edge<.008)y+=(this.random()*2-1)*.15*Math.exp(-edge*500);
            }break;
          }
          case 'room':{
            y=x+(this.delay(ch,.029)+this.delay(ch,.047)*.6+this.delay(ch,.073)*.35)*p.reverb/100;
            if(p.limiter)y=y/(1+Math.max(0,Math.abs(y)-.85));
            break;
          }
        }
        // Age zero is truly clean, except intentional mono format selection
        // and the final safety/room controls.
        if(a===0&&this.id!=='stereo'&&this.id!=='room')y=x;
        output[ch][i]=Number.isFinite(y)?y:0;
      }
      if(this.id==='room'&&!s.modules.stereo?.bypass&&s.modules.stereo?.params?.mono>0&&output.length>=2){
        const mono=Math.max(0,Math.min(1,s.modules.stereo.params.mono/100));
        const monoScale=Math.sqrt(1-mono);
        const outL=output[0][i],outR=output[1][i];
        const mid=(outL+outR)/2,side=(outL-outR)/2*monoScale;
        output[0][i]=mid+side;
        output[1][i]=mid-side;
      }
      if(this.id==='damage'){if(this.dip>0)this.dip--;if(this.sag>0)this.sag--;}
    }
    return true;
  }
}
registerProcessor('tapeyard-dsp',TapeProcessor);
