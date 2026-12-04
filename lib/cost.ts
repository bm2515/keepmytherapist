import type { PlanType } from "./model";
export type Benefits = {
  inNetworkCopay: number | null; inNetworkCoinsurance: number; inNetworkAllowed: number; inNetworkDeductible: number;
  outOfNetworkCovered: boolean; outOfNetworkDeductible: number; outOfNetworkCoinsurance: number; outOfNetworkAllowed: number;
};
export function demoBenefits(type: PlanType): Benefits {
  return {inNetworkCopay:type === "EPO" ? null : type === "HMO" ? 25 : 35,
    inNetworkCoinsurance:.2, inNetworkAllowed:135, inNetworkDeductible:0,
    outOfNetworkCovered:type === "PPO", outOfNetworkAllowed:140, outOfNetworkCoinsurance:.4, outOfNetworkDeductible:500};
}
const money = (amount: number) => Math.round(amount * 100)/100;
export function estimateCosts(fee: number, benefits: Benefits) {
  const allowed = Math.min(fee,benefits.outOfNetworkAllowed);
  const subjectToDeductible = Math.min(allowed,benefits.outOfNetworkDeductible);
  const reimbursement = benefits.outOfNetworkCovered ? money((allowed-subjectToDeductible)*(1-benefits.outOfNetworkCoinsurance)) : 0;
  const reimbursementAfterDeductible = benefits.outOfNetworkCovered ? money(allowed*(1-benefits.outOfNetworkCoinsurance)) : 0;
  const networkAllowed = Math.min(fee,benefits.inNetworkAllowed);
  const deductible = Math.min(networkAllowed,benefits.inNetworkDeductible);
  const network = money(deductible + Math.min(networkAllowed-deductible,benefits.inNetworkCopay ?? (networkAllowed-deductible)*benefits.inNetworkCoinsurance));
  return {fee,network,sca:network,reimbursement,reimbursementAfterDeductible,withoutAgreement:money(fee-reimbursement),
    afterDeductible:money(fee-reimbursementAfterDeductible),allowed,subjectToDeductible};
}

export function estimatePeriodCosts(fee:number,visits:number,benefits:Benefits) {
  let {inNetworkDeductible,outOfNetworkDeductible} = benefits;
  let inNetwork = 0;
  let outOfNetwork = 0;
  for (let visit=0; visit<visits; visit++) {
    const costs = estimateCosts(fee,{...benefits,inNetworkDeductible,outOfNetworkDeductible});
    inNetwork += costs.network;
    outOfNetwork += costs.withoutAgreement;
    inNetworkDeductible = Math.max(0,inNetworkDeductible-Math.min(fee,benefits.inNetworkAllowed));
    outOfNetworkDeductible -= costs.subjectToDeductible;
  }
  return {inNetwork:money(inNetwork),outOfNetwork:money(outOfNetwork),sca:money(inNetwork)};
}
