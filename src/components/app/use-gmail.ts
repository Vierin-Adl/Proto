"use client";

import { gmailSendingEnabled } from "@/lib/features";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export interface GmailStatus {
  configured: boolean;
  email: string | null;
}

const RESULTS: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "Gmail connected."],
  denied: [false, "Gmail sign-in was cancelled."],
  state: [false, "The sign-in expired or did not match. Please try again."],
  scope: [false, "Permission to send email was not granted. Connect again and tick the Gmail box."],
  domain: [false, "This Google account's domain is not allowed to use this app."],
  not_configured: [false, "Google sign-in is not configured on the server. See the README."],
  failed: [false, "Gmail sign-in failed. Please try again."],
};

/** Gmail connection of one app profile. */
export function useGmail(profileId: string | null) {
  const [loaded, setLoaded] = useState<{ profileId: string | null; status: GmailStatus } | null>(null);
  // Never show the previous profile's address while the new one is loading.
  const status = loaded?.profileId === profileId ? loaded.status : null;

  const refresh = useCallback(async () => {
    if (!gmailSendingEnabled()) return;
    try {
      const response = await fetch(`/api/auth/google/status?profile=${profileId ?? ""}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setLoaded({ profileId, status: await response.json() });
    } catch {
      toast.error("Could not check the Gmail connection.");
    }
  }, [profileId]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("gmail");
    if (result && RESULTS[result]) {
      const [ok, text] = RESULTS[result];
      // Deferred so the toaster is mounted.
      setTimeout(() => (ok ? toast.success : toast.error)(text), 0);
      url.searchParams.delete("gmail");
      window.history.replaceState(null, "", url);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request resolves
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const disconnect = useCallback(async () => {
    const response = await fetch(`/api/auth/google/disconnect?profile=${profileId}`, { method: "POST" }).catch(() => null);
    if (!response?.ok) return void toast.error("Could not disconnect. Try again.");
    const { revoked } = await response.json();
    if (revoked) toast.success("Gmail disconnected.");
    else toast.warning("Signed out here, but Google did not confirm. Remove access in your Google Account.");
    await refresh();
  }, [profileId, refresh]);

  return { status, refresh, disconnect };
}
