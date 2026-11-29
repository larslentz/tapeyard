import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Stereo extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'stereo',s);} }
