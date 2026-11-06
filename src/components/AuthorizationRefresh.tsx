import { getCurrentUser } from '@/api/self';
import { useAppDispatch } from '@/store/hooks';
import { saveUserInfoByAmount } from '@/store/user/userSlice';
import { clearAllStorage } from '@/utils/storage';
import { HttpError } from '@/utils/http';
import { useEffect } from 'react';

/** 在窗口恢复、权限拒绝和定期检查时同步有效权限。 */
export default function AuthorizationRefresh() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    let active = true;
    let inFlight = false;
    let pending = false;
    const refresh = async () => {
      if (!active || document.visibilityState === 'hidden') return;
      if (inFlight) {
        pending = true;
        return;
      }
      inFlight = true;
      try {
        const user = await getCurrentUser(false);
        if (active && user && !pending) dispatch(saveUserInfoByAmount(user));
      } catch (error) {
        if (
          active &&
          !pending &&
          error instanceof HttpError &&
          [401, 403].includes(error.status)
        ) {
          dispatch(saveUserInfoByAmount(null));
          clearAllStorage();
          window.location.replace('/login');
        }
      } finally {
        inFlight = false;
        if (pending && active) {
          pending = false;
          void refresh();
        }
      }
    };
    const endSession = () => {
      active = false;
      dispatch(saveUserInfoByAmount(null));
    };
    window.addEventListener('session-ended', endSession);
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    window.addEventListener('authorization-invalidated', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('session-ended', endSession);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('authorization-invalidated', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [dispatch]);
  return null;
}
