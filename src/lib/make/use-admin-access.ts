import { useEffect, useState } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { isSuperAdminEmail } from "@/lib/make/admin";
import { getMyAdminAccess } from "@/lib/make/admin-functions";

export function useAdminAccess(): { isAdmin: boolean; isSuperAdmin: boolean; checking: boolean } {
  const { user } = useCurrentUserState();
  const userId = user?.id;
  const isSuperAdmin = isSuperAdminEmail(user?.primaryEmail);
  const needsCheck = Boolean(userId) && !isSuperAdmin;
  const [access, setAccess] = useState<{ userId: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    if (!needsCheck || !userId) return;
    let live = true;
    getMyAdminAccess()
      .then((res) => {
        if (live) setAccess({ userId, isAdmin: res.isAdmin });
      })
      .catch(() => {
        if (live) setAccess({ userId, isAdmin: false });
      });
    return () => {
      live = false;
    };
  }, [userId, needsCheck]);

  const granted = access && access.userId === userId ? access.isAdmin : false;
  return {
    isAdmin: isSuperAdmin || granted,
    isSuperAdmin,
    checking: needsCheck && access?.userId !== userId,
  };
}
