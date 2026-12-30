import { requireStaffPage } from "@/server/auth/session";
import { PageHeader } from "@/components/admin/page-header";
import { TwoFactorPanel } from "@/components/admin/two-factor-panel";

export const metadata = { title: "Your security" };

export default async function SecurityPage() {
  const { profile } = await requireStaffPage("/admin/security");
  return (
    <>
      <PageHeader
        title="Your security"
        description="With two-step sign-in, a stolen password alone cannot open this admin."
      />
      <TwoFactorPanel enabled={profile.twoFactorEnabled} />
    </>
  );
}
