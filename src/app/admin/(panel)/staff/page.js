import { formatDate } from "@/lib/dates";
import { grantableBy, outranks } from "@/server/auth/permissions";
import { requireStaffPage } from "@/server/auth/session";
import { listInvitations, listStaff } from "@/server/modules/identity";
import { InviteButton } from "@/components/admin/staff/invite-button";
import { InvitationList } from "@/components/admin/staff/invitation-list";
import { TeamTable } from "@/components/admin/staff/team-table";
import { PageHeader } from "@/components/admin/page-header";

export const metadata = { title: "Staff" };

export default async function StaffPage() {
  const { actor } = await requireStaffPage("/admin/staff", "staff.manage");
  const [staff, invitations] = await Promise.all([listStaff(actor), listInvitations(actor)]);
  const grantable = grantableBy(actor);
  return (
    <>
      <PageHeader
        title="Staff"
        description="Who can work in this admin, and what each person may do."
        actions={<InviteButton grantable={grantable} />}
      />
      <TeamTable
        grantable={grantable}
        team={staff.map((member) => ({
          ...member,
          isSelf: member.id === actor.id,
          editable: outranks(actor, member),
          lastSeen: member.lastLoginAt ? formatDate(member.lastLoginAt) : "Never",
        }))}
      />
      <InvitationList
        invitations={invitations.map((invitation) => ({
          ...invitation,
          expires: formatDate(invitation.expiresAt),
        }))}
      />
    </>
  );
}
