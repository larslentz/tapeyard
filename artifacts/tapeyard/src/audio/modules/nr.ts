import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class NoiseReduction extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'nr',s);} }
