import { CheckCircle2, Clock, HeartHandshake, PackageCheck, Truck, XCircle, CircleDot } from 'lucide-react';
import type { DonationStatus } from '../types';

export function StatusBadge({ status }: { status: DonationStatus }) {
  const config: Record<
    DonationStatus,
    { bg: string; text: string; border: string; Icon: typeof CircleDot }
  > = {
    Available: {
      bg: 'bg-[#DDEFE5]',
      text: 'text-[#254A35]',
      border: 'border-[#B4D4BF]',
      Icon: CircleDot,
    },
    'Interest Received': {
      bg: 'bg-[#F2EDE3]',
      text: 'text-[#5C4B28]',
      border: 'border-[#DFD5C0]',
      Icon: HeartHandshake,
    },
    Accepted: {
      bg: 'bg-[#E8F0E8]',
      text: 'text-[#2D503C]',
      border: 'border-[#B8D1BE]',
      Icon: CheckCircle2,
    },
    'Pickup Scheduled': {
      bg: 'bg-[#E8F0E8]',
      text: 'text-[#2B4B5A]',
      border: 'border-[#BFD3DC]',
      Icon: Clock,
    },
    Collected: {
      bg: 'bg-[#DDEFE5]',
      text: 'text-[#234733]',
      border: 'border-[#A7CEB5]',
      Icon: Truck,
    },
    Completed: {
      bg: 'bg-[#355B45]',
      text: 'text-[#FAFAF5]',
      border: 'border-[#355B45]',
      Icon: PackageCheck,
    },
    Cancelled: {
      bg: 'bg-[#F5ECEA]',
      text: 'text-[#7B3A33]',
      border: 'border-[#E2C9C4]',
      Icon: XCircle,
    },
  };

  const { bg, text, border, Icon } = config[status] || config.Available;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${bg} ${text} ${border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
