import type { DashboardData } from '@redux/features/home';

export type Contribution = NonNullable<DashboardData['contribution']>;
export type BranchShare = Contribution['branches'][number];
export type ContributionPart = BranchShare['parts'][number];
export type MoneyKey = 'amount' | 'appointmentPay' | 'officeSales' | 'onlineSales';

export const sumParts = (parts: ContributionPart[], key: MoneyKey) =>
  parts.reduce((total, part) => total + Number(part[key]), 0);

export const belongsToBranch = (part: ContributionPart) =>
  part.doctorId !== null && Number(part.appointmentPay) !== 0;
