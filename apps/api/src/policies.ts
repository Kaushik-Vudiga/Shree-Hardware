import { Global, Injectable, Module, ServiceUnavailableException } from '@nestjs/common';
import type { SettlementPolicy } from './modules/tax.js';
import type { ReturnPolicy } from './modules/returns.js';

import type { KeyRing } from './modules/proof-keys.js';
import type { RefundLookup } from './modules/refunds.js';
// No defaults. The local server never installs test policies.
@Injectable()
export class Policies {
  refundLookup?: RefundLookup;
  settlement?: SettlementPolicy;
  proofKeys?: KeyRing;
  proofMaxBytes?: number;
  returns?: ReturnPolicy;
  requireSettlement() {
    if (!this.settlement)
      throw new ServiceUnavailableException('Tax, delivery and reservation rules are unavailable.');
    return this.settlement;
  }
  requireReturns() {
    if (!this.returns) throw new ServiceUnavailableException('Return terms are unavailable.');
    return this.returns;
  }
}
@Global()
@Module({ providers: [Policies], exports: [Policies] })
export class PolicyModule {}
