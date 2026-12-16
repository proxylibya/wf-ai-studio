'use client';

import type { SignUpFieldsState } from '../../hooks/use-sign-up-form';
import { CitySelect } from './CitySelect';
import { LibyanPhoneInput } from './LibyanPhoneInput';

interface SignUpFieldsProps {
  fields: SignUpFieldsState;
  updateField: <K extends keyof SignUpFieldsState>(key: K, value: SignUpFieldsState[K]) => void;
  otpStep: boolean;
  submitting: boolean;
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#C23B00] focus:ring-2 focus:ring-[#C23B00]/15 dark:border-[#323943] dark:bg-[#14171b] dark:text-slate-100';

function PrimaryIdentityFields({ fields, updateField, submitting }: Omit<SignUpFieldsProps, 'otpStep'>) {
  return (
    <>
      <div>
        <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          الاسم الكامل <span className="text-red-600">*</span>
        </label>
        <input id="signup-name" type="text" required disabled={submitting} value={fields.fullName} onChange={(e) => updateField('fullName', e.target.value)} className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor="signup-phone" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          رقم الهاتف <span className="text-red-600">*</span>
        </label>
        <LibyanPhoneInput id="signup-phone" value={fields.phone} onChange={(v) => updateField('phone', v)} disabled={submitting} />
      </div>
      <div>
        <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
          كلمة المرور <span className="text-red-600">*</span>
        </label>
        <input id="signup-password" type="password" required minLength={8} disabled={submitting} value={fields.password} onChange={(e) => updateField('password', e.target.value)} className={INPUT_CLASS} />
      </div>
    </>
  );
}

function LocationAndOtpFields({ fields, updateField, otpStep, submitting }: SignUpFieldsProps) {
  return (
    <>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <label htmlFor="signup-city" className="font-medium text-slate-800 dark:text-slate-200">
            المدينة <span className="text-red-600">*</span>
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400">قائمة ثابتة قابلة للبحث</span>
        </div>
        <CitySelect id="signup-city" value={fields.city} onChange={(c) => updateField('city', c)} disabled={submitting} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <label htmlFor="signup-shop" className="font-medium text-slate-800 dark:text-slate-200">اسم المحل</label>
          <span className="text-xs text-slate-500 dark:text-slate-400">اختياري</span>
        </div>
        <input id="signup-shop" type="text" disabled={submitting} value={fields.shopName} onChange={(e) => updateField('shopName', e.target.value)} className={INPUT_CLASS} />
      </div>
      {otpStep ? (
        <div>
          <label htmlFor="signup-otp" className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
            رمز التحقق SMS <span className="text-red-600">*</span>
          </label>
          <input id="signup-otp" type="text" inputMode="numeric" dir="ltr" required disabled={submitting} value={fields.otpCode} onChange={(e) => updateField('otpCode', e.target.value)} placeholder="000000" className={`font-mono-digits ${INPUT_CLASS}`} />
        </div>
      ) : null}
    </>
  );
}

export function SignUpFields(props: SignUpFieldsProps) {
  return (
    <>
      <PrimaryIdentityFields fields={props.fields} updateField={props.updateField} submitting={props.submitting} />
      <LocationAndOtpFields {...props} />
    </>
  );
}
