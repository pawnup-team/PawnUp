import { AppIcon } from "@/components/icons";
import { useNav } from "@/hooks/useRouter";
import { useSession } from "@/hooks/useSession";
import NextLink from "next/link";
import { useState } from "react";

/** Log in, or the signed-in User / Guest with log out. Compact on phones. */
export default function AccountMenu() {
  const { session, ready, signOut } = useSession();
  const router = useNav();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  if (!ready) return null;

  if (!session) {
    return (
      <NextLink href="/login" className="btn btn-primary btn-sm">
        Log in
      </NextLink>
    );
  }

  const { username, is_guest: isGuest } = session.participant;
  const name = isGuest ? "Guest" : (username ?? "Account");

  return (
    <div className={`dropdown dropdown-end ${open ? "dropdown-open" : ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Account menu, ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="btn btn-ghost btn-sm gap-2 px-1.5 sm:px-2"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-content">
          {name[0].toUpperCase()}
        </span>
        <span className="hidden max-w-32 truncate text-sm font-semibold lg:inline">
          {name}
        </span>
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            className="fixed inset-0 z-40 cursor-default"
            onClick={close}
          />
          <ul
            role="menu"
            className="dropdown-content menu z-50 mt-2 w-56 rounded-box border border-base-300 bg-base-100 p-2"
          >
            <li className="menu-title pointer-events-none px-3 py-2">
              <span className="text-base-content">{name}</span>
              <span className="text-xs font-normal">
                {isGuest ? "Casual games only" : "Signed in"}
              </span>
            </li>
            {!isGuest && (
              <li>
                <NextLink href="/password" onClick={close}>
                  <AppIcon name="lock" className="size-4" />
                  Change password
                </NextLink>
              </li>
            )}
            {!isGuest && username && (
              <li>
                <NextLink
                  href={`/profile?u=${encodeURIComponent(username)}`}
                  onClick={close}
                >
                  <AppIcon name="guest" className="size-4" />
                  My profile
                </NextLink>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => {
                  close();
                  signOut();
                  router.push("/");
                }}
              >
                <AppIcon name="logout" className="size-4" />
                Log out
              </button>
            </li>
          </ul>
        </>
      )}
    </div>
  );
}
