import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Saturation extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'saturation',s);} }
