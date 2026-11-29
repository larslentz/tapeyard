import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Transport extends WorkletModule { constructor(c:BaseAudioContext,s:Settings,extra:Record<string,number>){super(c,'transport',s,extra);} }
