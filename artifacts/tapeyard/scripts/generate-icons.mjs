// Dependency-free, local cassette icons for installable PWA manifests.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let b=0;b<8;b++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function chunk(type,data){
  const tag=Buffer.from(type),body=Buffer.concat([tag,data]);let crc=0xffffffff;
  for(const b of body)crc=crcTable[(crc^b)&255]^(crc>>>8);
  const n=Buffer.alloc(4),check=Buffer.alloc(4);n.writeUInt32BE(data.length);check.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([n,body,check]);
}
for(const size of [192,512]){
  const raw=Buffer.alloc(size*(1+size*4));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const X=x/size,Y=y/size;let color=[26,18,13];
    if(X>.12&&X<.88&&Y>.25&&Y<.75)color=[205,184,145];
    if(X>.16&&X<.84&&Y>.3&&Y<.43)color=[201,86,48];
    if(X>.2&&X<.8&&Y>.47&&Y<.63)color=[41,31,24];
    for(const cx of [.32,.68]){
      const d=Math.hypot(X-cx,Y-.55);
      if(d<.065)color=[228,214,184];
      if(d<.024)color=[26,18,13];
    }
    if(X>.3&&X<.7&&Y>.68&&Y<.72)color=[41,31,24];
    const i=y*(size*4+1)+1+x*4;raw.set([...color,255],i);
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
  writeFileSync(new URL(`../public/icon-${size}.png`,import.meta.url),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
