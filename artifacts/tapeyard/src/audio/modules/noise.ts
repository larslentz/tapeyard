import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Noise extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'noise',s);} }
