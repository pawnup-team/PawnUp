import { setUnauthorisedHandler } from "@/lib/api";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { useSession } from "./useSession";

/** A 401 from any REST call signs the person out and sends them to /login with a message. */
export function useSessionExpiry() {
  const router = useRouter();
  const { signOut } = useSession();

  useEffect(() => {
    setUnauthorisedHandler(() => {
      signOut();
      router.push("/login?reason=expired");
    });
    return () => setUnauthorisedHandler(undefined);
  }, [router, signOut]);
}
