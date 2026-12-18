import { ShieldCheck } from 'lucide-react';
import { ALL_PAYMENT_METHODS } from '../lib/travelLogic';
import type { PaymentMethod } from '../types';

interface DemoPaymentBoxProps {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  allowCashOnArrival?: boolean;
  idPrefix: string;
}

export function DemoPaymentBox({
  value,
  onChange,
  allowCashOnArrival = false,
  idPrefix,
}: DemoPaymentBoxProps) {
  const methods: PaymentMethod[] = [...ALL_PAYMENT_METHODS];
  if (allowCashOnArrival) {
    methods.push('Cash on Arrival');
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
      <label
        htmlFor={`${idPrefix}-payment`}
        className="mb-1.5 block text-xs font-semibold text-slate-700"
      >
        Select Payment Method
      </label>
      <select
        id={`${idPrefix}-payment`}
        value={value}
        onChange={(e) => onChange(e.target.value as PaymentMethod)}
        className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
      >
        {methods.map((method) => (
          <option key={method} value={method}>
            {method === 'Paytm' || method === 'PhonePe'
              ? `${method} Payment Gateway (Sandbox)`
              : method === 'Cash on Arrival'
              ? 'Cash on Arrival (Pay at Hotel)'
              : `${method} (Sandbox Checkout)`}
          </option>
        ))}
      </select>
      <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" />
        <span>
          {value === 'Cash on Arrival'
            ? 'Pay directly at check-in. No card numbers or CVV are ever collected.'
            : 'Next step opens secure TravelGo Payment Checkout. Booking confirms only after verified payment.'}
        </span>
      </p>
    </div>
  );
}
