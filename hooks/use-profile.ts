'use client';

import { useEffect, useState } from 'react';
import { changeMerchantPasswordRequest, fetchProfile, updateProfile } from '../lib/profile-client';
import type { ProfileUserDto } from '../shared/contracts/index';

function useInitialProfile() {
  const [user, setUser] = useState<ProfileUserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('طرابلس');
  const [shopName, setShopName] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchProfile()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          if (res.error.code === 'UNAUTHORIZED') setAuthRequired(true);
          else setLoadError(res.error.message);
          return;
        }
        setUser(res.data.user);
        setFullName(res.data.user.fullName);
        setCity(res.data.user.city);
        setShopName(res.data.user.shopName ?? '');
      })
      .catch(() => { if (active) setLoadError('تعذر تحميل بيانات الملف الشخصي'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return { user, setUser, loading, authRequired, fullName, setFullName, city, setCity, shopName, setShopName, loadError };
}

function usePasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordStatus(null); setPasswordError(null); setSavingPassword(true);
    try {
      const res = await changeMerchantPasswordRequest({ currentPassword, newPassword });
      if (!res.ok) setPasswordError(res.error.message);
      else { setCurrentPassword(''); setNewPassword(''); setPasswordStatus(res.data.message); }
    } catch { setPasswordError('تعذر تحديث كلمة المرور، حاول لاحقا'); }
    finally { setSavingPassword(false); }
  }

  return { currentPassword, setCurrentPassword, newPassword, setNewPassword, savingPassword, passwordStatus, passwordError, savePassword };
}

export function useProfile() {
  const state = useInitialProfile();
  const pw = usePasswordChangeForm();
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileStatus(null); setProfileError(null); setSavingProfile(true);
    try {
      const res = await updateProfile({
        fullName: state.fullName,
        city: state.city as Parameters<typeof updateProfile>[0]['city'],
        shopName: state.shopName.trim() || null,
      });
      if (!res.ok) setProfileError(res.error.message);
      else { state.setUser(res.data.user); setProfileStatus('تم حفظ التغييرات بنجاح'); }
    } catch { setProfileError('تعذر حفظ البيانات، حاول لاحقا'); }
    finally { setSavingProfile(false); }
  }

  return {
    ...state, ...pw, savingProfile, profileStatus,
    profileError: profileError ?? state.loadError, saveProfile,
  };
}
