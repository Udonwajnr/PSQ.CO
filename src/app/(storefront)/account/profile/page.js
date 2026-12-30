import { Suspense } from "react";
import { formatDate } from "@/lib/dates";
import { deviceName } from "@/lib/device-name";
import { requireCustomerPage } from "@/server/auth/session";
import { isStaff } from "@/server/auth/permissions";
import { listSessions } from "@/server/modules/identity";
import { DeleteAccount } from "@/components/storefront/account/delete-account";
import { DeviceList } from "@/components/storefront/account/device-list";
import { EmailForm } from "@/components/storefront/account/email-form";
import { PhotoForm } from "@/components/storefront/account/photo-form";
import { ProfileForm } from "@/components/storefront/account/profile-form";
import { AccountPlaceholder, AccountSection, AccountTitle } from "@/components/storefront/account/section";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <AccountTitle>Profile</AccountTitle>
      <Suspense fallback={<AccountPlaceholder />}>
        <Profile />
      </Suspense>
    </>
  );
}

async function Profile() {
  const { actor, sessionId, profile } = await requireCustomerPage("/account/profile");
  const devices = (await listSessions(actor, sessionId)).map(({ id, userAgent, createdAt, current }) => ({
    id,
    current,
    name: deviceName(userAgent),
    since: formatDate(createdAt),
  }));
  return (
    <>
      <AccountSection title="Your details">
        <ProfileForm profile={profile} />
      </AccountSection>
      <AccountSection title="Photo">
        <PhotoForm image={profile.image} initials={profile.firstName[0] + profile.lastName[0]} />
      </AccountSection>
      <AccountSection title="Email and password">
        <p className="break-all">{profile.email}</p>
        <p className="text-sm text-muted-foreground">
          {profile.emailVerified ? "Confirmed" : "Not confirmed yet"}
        </p>
        <EmailForm email={profile.email} />
        <div>
          <TextLink href="/forgot-password">Change your password by email</TextLink>
        </div>
      </AccountSection>
      <AccountSection title="Where you’re signed in">
        <DeviceList devices={devices} />
      </AccountSection>
      {isStaff(actor) ? null : (
        <AccountSection title="Delete account">
          <DeleteAccount />
        </AccountSection>
      )}
    </>
  );
}
