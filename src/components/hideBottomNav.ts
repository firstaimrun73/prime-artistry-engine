/** Routes where the global mobile bottom tab bar must be hidden. */
export function hideBottomNav(pathname: string): boolean {
  // AI Studio is full-screen chrome — hamburger only, no bottom tabs
  if (pathname === "/studio" || pathname.startsWith("/studio/")) return true;
  if (pathname.startsWith("/editor")) return true;
  if (pathname === "/music" || pathname.startsWith("/music/")) return true;
  if (pathname === "/about" || pathname.startsWith("/about/")) return true;
  if (pathname.startsWith("/sample/")) return true;
  if (pathname === "/auth" || pathname.startsWith("/auth")) return true;
  if (pathname.startsWith("/checkout")) return true;
  return false;
}
