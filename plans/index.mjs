// The twenty floors, by number.
import f1 from './etage-01.mjs';
import f2 from './etage-02.mjs';
import f3 from './etage-03.mjs';
import f4 from './etage-04.mjs';
import f5 from './etage-05.mjs';
import f6 from './etage-06.mjs';
import f7 from './etage-07.mjs';
import f8 from './etage-08.mjs';
import f9 from './etage-09.mjs';
import f10 from './etage-10.mjs';
import f11 from './etage-11.mjs';
import f12 from './etage-12.mjs';
import f13 from './etage-13.mjs';
import f14 from './etage-14.mjs';
import f15 from './etage-15.mjs';
import f16 from './etage-16.mjs';
import f17 from './etage-17.mjs';
import f18 from './etage-18.mjs';
import f19 from './etage-19.mjs';
import f20 from './etage-20.mjs';

export const PLANS = Object.fromEntries([f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12, f13, f14, f15, f16, f17, f18, f19, f20].map((plan) => [plan.number, plan]));
