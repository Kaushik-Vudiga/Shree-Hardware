import { D } from './modules/pricing.js';
import type { ReturnPolicy } from './modules/returns.js';
// Synthetic demonstration only. Subtract already allocated paise from the
// cumulative rounded entitlement so the last unit absorbs the residue.
export const sampleAllocation: ReturnPolicy['refundable'] = (line) =>
  new D(line.lineTotal)
    .mul(new D(line.priorBase).plus(line.returnedBase))
    .div(line.orderedBase)
    .toDecimalPlaces(2, D.ROUND_DOWN)
    .minus(line.priorAmount)
    .toFixed(2);
