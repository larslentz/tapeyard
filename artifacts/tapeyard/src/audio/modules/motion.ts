import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Motion extends WorkletModule {
  constructor(c:BaseAudioContext,s:Settings,clock:Record<string,number>={}){
    super(c,'motion',s,clock);
  }
}
