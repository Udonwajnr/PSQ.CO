import { ActionDialog } from "@/components/admin/action-dialog";

const quantity = { name: "quantity", label: "How many", type: "whole", required: "Enter how many." };
const reason = { name: "reason", label: "Why", required: "Say why.", max: 300 };

/** Every change asks for a reason: it goes into the stock history with your name. */
export function StockActions({ item, permissions }) {
  const path = `/api/admin/inventory/${item.id}`;
  const may = (permission) => permissions.includes(permission);
  return (
    <div className="flex flex-wrap gap-2">
      {may("inventory.receive") ? (
        <ActionDialog
          label="Receive"
          title={`Receive ${item.sku}`}
          description={`${item.onHand} in the store now.`}
          path={`${path}/receive`}
          fields={[quantity, { ...reason, label: "From where", required: "Say where it came from." }]}
          confirm="Add to stock"
          done="Stock added."
        />
      ) : null}
      {may("inventory.adjust") ? (
        <ActionDialog
          label="Correct"
          title={`Correct ${item.sku}`}
          description={`${item.onHand} in the store, ${item.reserved} of them set aside for orders.`}
          path={`${path}/adjust`}
          fields={[
            {
              name: "type",
              label: "What happened",
              required: "Choose what happened.",
              options: [
                { value: "", label: "Choose" },
                { value: "STOCK_ADJUSTMENT_INCREASE", label: "Counted more than recorded" },
                { value: "STOCK_ADJUSTMENT_DECREASE", label: "Counted less than recorded" },
                { value: "DAMAGED_STOCK", label: "Damaged" },
                { value: "LOST_STOCK", label: "Lost" },
              ],
            },
            { ...quantity, label: "By how many" },
            reason,
          ]}
          confirm="Save correction"
          done="Stock corrected."
        />
      ) : null}
      {may("inventory.update") ? (
        <ActionDialog
          label="Low level"
          title={`When is ${item.sku} low?`}
          path={path}
          method="PATCH"
          fields={[
            {
              name: "reorderThreshold",
              label: "Low at or below",
              type: "whole",
              required: "Enter a number.",
              value: String(item.reorderThreshold),
            },
          ]}
          done="Low level saved."
        />
      ) : null}
    </div>
  );
}
