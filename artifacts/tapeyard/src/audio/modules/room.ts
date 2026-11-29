import { WorkletModule } from './base';
import type { Settings } from '../settings';
export class Room extends WorkletModule { constructor(c:BaseAudioContext,s:Settings){super(c,'room',s);} }
