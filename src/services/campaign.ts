import { Campaign, Asset, type CampaignDoc } from "@/models";
import { connectDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { PublicCampaign } from "@/lib/types";
import { writeAudit } from "./audit";

const DEFAULTS = {
  slug: "main",
  couple_names: "Pranita & Vishal",
  campaign_title: "Two Hearts, One Beautiful Journey",
  description:
    "As we begin this beautiful new chapter together, your blessings and wishes mean the world to us. If you'd like to be part of our journey, you can contribute towards our future here.",
  wedding_date: null,
  venue: null,
  target_amount_paise: null,
  upi_id: "",
  qr_image_url: null,
  min_amount_paise: 10000, // ₹100
  max_amount_paise: 100000000, // ₹10,00,000
  suggested_amounts_paise: [50000, 100000, 250000, 500000, 1000000],
  is_active: true,
  contributions_enabled: true,
  public_wishes: true,
  contact_info: null,
};

/** The single MVP campaign. Created with editable placeholder content on first access. */
export async function getCampaignDoc(): Promise<CampaignDoc> {
  await connectDb();
  const doc = await Campaign.findOneAndUpdate(
    { slug: "main" },
    { $setOnInsert: DEFAULTS },
    { upsert: true, new: true },
  ).lean<CampaignDoc>();
  return doc!;
}

export function toPublicCampaign(c: CampaignDoc): PublicCampaign {
  const hasPayment = Boolean(c.upi_id || c.qr_image_url);
  return {
    couple_names: c.couple_names,
    campaign_title: c.campaign_title,
    description: c.description,
    wedding_date: c.wedding_date,
    venue: c.venue,
    target_amount_paise: c.target_amount_paise,
    upi_id: c.upi_id,
    qr_image_url: c.qr_image_url,
    min_amount_paise: c.min_amount_paise,
    max_amount_paise: c.max_amount_paise,
    suggested_amounts_paise: c.suggested_amounts_paise,
    is_active: c.is_active,
    contributions_enabled: c.contributions_enabled,
    accepting_contributions: c.is_active && c.contributions_enabled && hasPayment,
    public_wishes: c.public_wishes,
    contact_info: c.contact_info,
  };
}

export async function getPublicCampaign(): Promise<PublicCampaign> {
  return toPublicCampaign(await getCampaignDoc());
}

export interface SettingsPatch {
  couple_names?: string;
  campaign_title?: string;
  description?: string;
  wedding_date?: string | null;
  venue?: string | null;
  target_amount?: number | null; // paise (already converted by the validator)
  upi_id?: string;
  min_amount?: number;
  max_amount?: number;
  suggested_amounts?: number[];
  is_active?: boolean;
  contributions_enabled?: boolean;
  public_wishes?: boolean;
  contact_info?: string | null;
}

export async function updateCampaign(patch: SettingsPatch, adminId: string): Promise<CampaignDoc> {
  const current = await getCampaignDoc();
  const set: Record<string, unknown> = {};
  const map: Record<string, string> = {
    couple_names: "couple_names",
    campaign_title: "campaign_title",
    description: "description",
    wedding_date: "wedding_date",
    venue: "venue",
    target_amount: "target_amount_paise",
    upi_id: "upi_id",
    min_amount: "min_amount_paise",
    max_amount: "max_amount_paise",
    suggested_amounts: "suggested_amounts_paise",
    is_active: "is_active",
    contributions_enabled: "contributions_enabled",
    public_wishes: "public_wishes",
    contact_info: "contact_info",
  };
  for (const [k, field] of Object.entries(map)) {
    const v = (patch as Record<string, unknown>)[k];
    if (v !== undefined) set[field] = v;
  }
  const min = (set.min_amount_paise as number | undefined) ?? current.min_amount_paise;
  const max = (set.max_amount_paise as number | undefined) ?? current.max_amount_paise;
  if (min > max) throw new AppError("Maximum must be at least the minimum", 400);

  const updated = await Campaign.findOneAndUpdate({ slug: "main" }, { $set: set }, { new: true }).lean<CampaignDoc>();
  await writeAudit({
    admin_id: adminId,
    action: "SETTINGS_UPDATED",
    entity_type: "campaign",
    entity_id: current._id as never,
    details: { fields: Object.keys(set) },
  });
  return updated!;
}

const QR_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const QR_MAX_BYTES = 1_000_000;

export async function saveQrImage(data: Buffer, contentType: string, adminId: string): Promise<string> {
  if (!QR_TYPES.has(contentType)) throw new AppError("QR image must be PNG, JPEG or WebP", 400);
  if (data.length === 0 || data.length > QR_MAX_BYTES) throw new AppError("QR image must be under 1 MB", 400);
  if (!hasImageMagic(data, contentType)) throw new AppError("File content does not match an image", 400);
  const campaign = await getCampaignDoc();
  await Asset.findOneAndUpdate(
    { key: "upi_qr" },
    { $set: { content_type: contentType, data, updated_at: new Date() } },
    { upsert: true },
  );
  const url = `/api/qr?v=${Date.now()}`;
  await Campaign.updateOne({ slug: "main" }, { $set: { qr_image_url: url } });
  await writeAudit({
    admin_id: adminId,
    action: "QR_UPDATED",
    entity_type: "campaign",
    entity_id: campaign._id as never,
    details: { bytes: data.length, content_type: contentType },
  });
  return url;
}

function hasImageMagic(d: Buffer, type: string): boolean {
  if (type === "image/png") return d.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (type === "image/jpeg") return d[0] === 0xff && d[1] === 0xd8;
  if (type === "image/webp") return d.subarray(0, 4).toString() === "RIFF" && d.subarray(8, 12).toString() === "WEBP";
  return false;
}

export async function getQrImage(): Promise<{ data: Buffer; contentType: string } | null> {
  await connectDb();
  const a = await Asset.findOne({ key: "upi_qr" }).lean();
  if (!a) return null;
  return { data: Buffer.from(a.data as unknown as Uint8Array), contentType: a.content_type };
}
