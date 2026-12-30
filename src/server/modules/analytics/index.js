import "server-only";

/** Figures for the people who run the store. Reads only. Everything needs analytics.read. */
export { customerSalesSchema, productSalesSchema, salesQuerySchema } from "./analytics.schema";
export { customerSales, productSales, salesReport } from "./sales.service";
