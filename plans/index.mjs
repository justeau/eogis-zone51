// The twenty floors, by number.
import f1 from './floor-01.mjs';
import f2 from './floor-02.mjs';
import f3 from './floor-03.mjs';
import f4 from './floor-04.mjs';
import f5 from './floor-05.mjs';
import f6 from './floor-06.mjs';
import f7 from './floor-07.mjs';
import f8 from './floor-08.mjs';
import f9 from './floor-09.mjs';
import f10 from './floor-10.mjs';
import f11 from './floor-11.mjs';
import f12 from './floor-12.mjs';
import f13 from './floor-13.mjs';
import f14 from './floor-14.mjs';
import f15 from './floor-15.mjs';
import f16 from './floor-16.mjs';
import f17 from './floor-17.mjs';
import f18 from './floor-18.mjs';
import f19 from './floor-19.mjs';
import f20 from './floor-20.mjs';

export const PLANS = Object.fromEntries([f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12, f13, f14, f15, f16, f17, f18, f19, f20].map((plan) => [plan.number, plan]));
