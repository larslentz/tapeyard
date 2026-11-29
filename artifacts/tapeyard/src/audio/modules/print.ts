import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class PrintThrough extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'print',s);} }
