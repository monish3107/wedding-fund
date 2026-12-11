import { Campaign, type CampaignDoc } from "./Campaign";
import { Donation, type DonationDoc } from "./Donation";
import { Admin, type AdminDoc } from "./Admin";
import { AuditLog, type AuditLogDoc } from "./AuditLog";
import { Counter, RateLimit, Asset } from "./misc";

export { Campaign, Donation, Admin, AuditLog, Counter, RateLimit, Asset };
export type { CampaignDoc, DonationDoc, AdminDoc, AuditLogDoc };

/** Make sure indexes (notably the unique ones) exist before the first write. */
export async function initModels(): Promise<void> {
  await Promise.all([Campaign, Donation, Admin, AuditLog, RateLimit, Asset].map((m) => m.init()));
}
