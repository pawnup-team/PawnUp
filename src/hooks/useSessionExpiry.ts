import { setUnauthorisedHandler } from "@/lib/api";
import { useNav } from "@/hooks/useRouter";
import { useEffect } from "react";
import { useSession } from "./useSession";

/** A 401 from any REST call signs the person out and sends them to /login with a message. */
export function useSessionExpiry() {
  const router = useNav();
  const { signOut } = useSession();

  useEffect(() => {
    setUnauthorisedHandler(() => {
      signOut();
      router.push("/login?reason=expired");
    });
    return () => setUnauthorisedHandler(undefined);
  }, [router, signOut]);
}
