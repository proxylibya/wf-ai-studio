'use client';

export interface LibyanPhoneInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}

function LibyanFlagBadge() {
  return (
    <span
      dir="ltr"
      className="flex shrink-0 items-center gap-2 border-s border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 select-none dark:border-[#2e353e] dark:bg-[#22272e] dark:text-slate-200"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 w-5 flex-col overflow-hidden rounded-[2px] border border-slate-300/70 dark:border-slate-600"
      >
        <span className="h-1 w-full bg-[#E70013]" />
        <span className="h-1.5 w-full bg-[#111111]" />
        <span className="h-1 w-full bg-[#239E46]" />
      </span>
      <span className="font-mono-digits">+218</span>
    </span>
  );
}

export function LibyanPhoneInput({ id, value, onChange, required = true, disabled = false }: LibyanPhoneInputProps) {
  return (
    <div className="flex h-11 w-full overflow-hidden rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-[#C23B00] focus-within:ring-2 focus-within:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:focus-within:border-[#FF8B00]">
      <input
        id={id}
        name="phone"
        type="tel"
        inputMode="tel"
        dir="ltr"
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="91 000 0000"
        autoComplete="tel-national"
        className="font-mono-digits h-full min-w-0 flex-1 bg-transparent px-3 text-start text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      <LibyanFlagBadge />
    </div>
  );
}
