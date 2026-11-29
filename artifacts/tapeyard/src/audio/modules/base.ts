import type { Settings } from '../settings';
export class DSPModule {
  input: GainNode; output: GainNode; params: Record<string,number>; bypass: boolean;
  protected dry: GainNode; protected wet: GainNode;
  protected nodes: AudioNode[] = [];
  constructor(protected context: BaseAudioContext, public id: string, protected settings: Settings) {
    this.input=context.createGain();this.output=context.createGain();this.dry=context.createGain();this.wet=context.createGain();
    this.params={...settings.modules[id].params};this.bypass=settings.modules[id].bypass;
    this.input.connect(this.dry).connect(this.output);this.wet.connect(this.output);
    this.dry.gain.value=this.bypass?1:0;this.wet.gain.value=this.bypass?0:1;
  }
  serialize(){return {bypass:this.bypass,params:{...this.params}};}
  deserialize(value: Settings['modules'][string]){this.update({...this.settings,modules:{...this.settings.modules,[this.id]:value}});}
  update(s:Settings){
    this.settings=s;this.params={...s.modules[this.id].params};this.bypass=s.modules[this.id].bypass;
    this.dry.gain.setTargetAtTime(this.bypass?1:0,this.context.currentTime,.01);
    this.wet.gain.setTargetAtTime(this.bypass?0:1,this.context.currentTime,.01);
  }
  dispose(){for(const n of [this.input,this.output,this.dry,this.wet,...this.nodes])n.disconnect();}
}
export class WorkletModule extends DSPModule {
  node: AudioWorkletNode;
  constructor(c:BaseAudioContext,id:string,s:Settings,extra:Record<string,number>={}){
    super(c,id,s);
    this.node=new AudioWorkletNode(c,'tapeyard-dsp',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{id,settings:s,...extra}});
    this.input.connect(this.node).connect(this.wet);this.nodes.push(this.node);
  }
  update(s:Settings){super.update(s);this.node.port.postMessage({settings:s});}
  dispose(){this.node.port.postMessage({dispose:true});this.node.port.close();super.dispose();}
}
