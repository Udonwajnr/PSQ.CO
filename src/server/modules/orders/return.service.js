import "server-only";
import { requirePermission } from "@/server/auth/permissions";
import { getDatabase, runInTransaction } from "@/server/db/connection";
import { conflict, notFoundError } from "@/server/errors/app-error";
import { signature } from "@/server/modules/audit";
import { restockReturn } from "@/server/modules/inventory";
import { byStaff, lockOrder, logEvent } from "./order.state";
import { toStaffReturn } from "./order.view";

/*
 * Pieces coming back. Stock goes up only after someone has looked at them and said they can be sold
 * again. Money is separate: closing a return says nothing about a refund.
 */

const PAGE_SIZE = 25;
const STEPS = {
  approve: { from: "REQUESTED", to: "APPROVED", said: "Accepted the return of" },
  reject: { from: "REQUESTED", to: "REJECTED", said: "Refused the return of" },
  inspect: { from: "APPROVED", to: "INSPECTED", said: "Checked the return of" },
};

export async function listReturns(actor, { status, page = 1 } = {}) {
  requirePermission(actor, "returns.read");
  const where = status ? { status } : {};
  const [rows, total] = await Promise.all([
    getDatabase().returnRequest.findMany({
      where,
      include: {
        order: { select: { id: true, number: true } },
        orderItem: { select: { name: true, variantName: true, sku: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getDatabase().returnRequest.count({ where }),
  ]);
  return {
    items: rows.map((row) => ({ ...toStaffReturn(row), order: row.order, ...row.orderItem })),
    pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
  };
}

export async function decideReturn(actor, id, { action, staffNote, inspection = null }) {
  requirePermission(actor, "returns.manage");
  const step = STEPS[action];
  return runInTransaction(async (tx) => {
    const found = await tx.returnRequest.findUnique({ where: { id }, select: { orderId: true } });
    if (!found) throw notFoundError("There is no such return.");
    const order = await lockOrder(tx, found.orderId);
    const item = order.items.find(({ returns }) => returns.some((entry) => entry.id === id));
    const request = item.returns.find((entry) => entry.id === id);
    if (request.status !== step.from) throw conflict("This return is not at that step any more.");

    const restocked =
      inspection === "RESELLABLE" &&
      (await restockReturn(
        tx,
        { orderId: order.id, variantId: item.variantId, quantity: request.quantity },
        actor,
      ));
    const { actorId, actorName } = await signature(tx, actor);
    const updated = await tx.returnRequest.update({
      where: { id },
      data: {
        status: step.to,
        inspection,
        restocked,
        staffNote: staffNote || request.staffNote,
        handledById: actorId,
        handledByName: actorName,
      },
    });
    const outcome = action === "inspect" ? (restocked ? ". Back in stock" : ". Not put back in stock") : "";
    await logEvent(
      tx,
      order,
      "REQUEST",
      `${step.said} ${request.quantity} × ${item.name}${outcome}`,
      byStaff(actor),
    );
    return toStaffReturn(updated);
  });
}
