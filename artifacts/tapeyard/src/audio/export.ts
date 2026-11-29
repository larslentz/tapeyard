export function downloadBlob(blob:Blob,filename:string){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function wav(buffer:AudioBuffer){
  const channels=buffer.numberOfChannels,bytes=buffer.length*channels*3;
  const data=new ArrayBuffer(44+bytes),v=new DataView(data);
  const text=(at:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
  text(0,'RIFF');v.setUint32(4,36+bytes,true);text(8,'WAVE');text(12,'fmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);
  v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*3,true);
  v.setUint16(32,channels*3,true);v.setUint16(34,24,true);text(36,'data');v.setUint32(40,bytes,true);
  const arrays=Array.from({length:channels},(_,ch)=>buffer.getChannelData(ch));
  let pos=44;
  for(let i=0;i<buffer.length;i++)for(let ch=0;ch<channels;ch++){
    const f=Math.max(-1,Math.min(1,arrays[ch][i])),sample=Math.round(f*(f<0?8388608:8388607));
    v.setUint8(pos++,sample&255);v.setUint8(pos++,(sample>>8)&255);v.setUint8(pos++,(sample>>16)&255);
  }
  return new Blob([data],{type:'audio/wav'});
}
export async function downloadAudio(buffer:AudioBuffer,format:'wav'|'mp3',filename:string,onProgress:(p:number)=>void){
  onProgress(0);
  const basename=filename.replace(/\.[^/.]+$/,'')+'-tapeyard';
  if(format==='wav'){downloadBlob(wav(buffer),basename+'.wav');onProgress(1);return;}
  const { Mp3Encoder }=await import('@breezystack/lamejs');
  const channels=Math.min(2,buffer.numberOfChannels),encoder=new Mp3Encoder(channels,buffer.sampleRate,320);
  const chunks:Uint8Array<ArrayBuffer>[]=[];
  const left=buffer.getChannelData(0),right=buffer.getChannelData(Math.min(1,channels-1));
  const block=1152,L=new Int16Array(block),R=new Int16Array(block);
  for(let at=0;at<buffer.length;at+=block){
    const n=Math.min(block,buffer.length-at);
    for(let i=0;i<n;i++){L[i]=Math.round(Math.max(-1,Math.min(1,left[at+i]))*32767);R[i]=Math.round(Math.max(-1,Math.min(1,right[at+i]))*32767);}
    const encoded=encoder.encodeBuffer(L.subarray(0,n),R.subarray(0,n));
    if(encoded.length)chunks.push(new Uint8Array(encoded));
    if(at%(block*64)===0){onProgress(at/buffer.length);await new Promise(resolve=>setTimeout(resolve,0));}
  }
  const end=encoder.flush();if(end.length)chunks.push(new Uint8Array(end));
  downloadBlob(new Blob(chunks,{type:'audio/mpeg'}),basename+'.mp3');onProgress(1);
}
