import { useAuth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-config";
import { shouldShowAds } from "@/lib/policy";

/**
 * Small unobtrusive notice for free users / guests on ad-supported pages.
 */
export function AdsSupportNotice({ className = "" }: { className?: string }) {
  const { user, profile, loading } = useAuth();
  if (loading) return null;

  const admin = isAdminEmail(profile?.email);
  const isGuest = !user;
  const show =
    isGuest ||
    (!!profile &&
      shouldShowAds({
        plan: profile.plan,
        email: profile.email,
        isAdmin: admin,
        isGuest: false,
      }));

  if (!show) return null;

  return (
    <p
      className={`mx-auto max-w-lg px-3 text-center text-[11px] leading-relaxed text-muted-foreground ${className}`}
      data-ads-notice="support"
    >
      Motio2edit is supported by advertisements and sponsors. Your support helps us continue
      providing free creative tools.
    </p>
  );
}
