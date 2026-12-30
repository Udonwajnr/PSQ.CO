import { ActionDialog } from "@/components/admin/action-dialog";

export function ReturnActions({ request }) {
  const path = `/api/admin/returns/${request.id}`;
  const note = { name: "staffNote", label: "Note for staff (optional)", max: 500 };
  if (request.status === "REQUESTED") {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionDialog
          label="Accept"
          title="Accept this return?"
          description="The customer sees that the return is approved. Tell them where to send the piece."
          path={path}
          body={{ action: "approve" }}
          fields={[note]}
          confirm="Accept return"
          done="Return accepted."
        />
        <ActionDialog
          label="Refuse"
          title="Refuse this return?"
          description="The customer sees that it was not accepted. Your reason stays with staff."
          path={path}
          body={{ action: "reject" }}
          fields={[{ ...note, label: "Reason, for staff", required: "Say why." }]}
          confirm="Refuse return"
          done="Return refused."
          danger
        />
      </div>
    );
  }
  if (request.status === "APPROVED") {
    return (
      <ActionDialog
        label="Record the check"
        title="The piece is back"
        description="Only a piece that can be sold again goes back in stock. This sends no refund."
        path={path}
        body={{ action: "inspect" }}
        fields={[
          {
            name: "inspection",
            label: "Condition",
            required: "Say whether it can be sold again.",
            options: [
              { value: "", label: "Choose" },
              { value: "RESELLABLE", label: "Can be sold again" },
              { value: "NOT_RESELLABLE", label: "Can’t be sold again" },
            ],
          },
          note,
        ]}
        done="Return checked."
      />
    );
  }
  return null;
}
