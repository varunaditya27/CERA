import { CheckCircle, Hourglass, WarningCircle, XCircle } from '@phosphor-icons/react';

const icons = { trusted: CheckCircle, drifting: WarningCircle, unreliable: XCircle, waiting: Hourglass } as const;

export default function StatusIcon({ status }: { status: string }) {
  const Icon = icons[status as keyof typeof icons] ?? Hourglass;
  return <Icon weight="fill" size={16} aria-hidden="true" />;
}
