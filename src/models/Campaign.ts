import { Schema, model, models, type Model } from "mongoose";

export interface CampaignDoc {
  _id: unknown;
  slug: string;
  couple_names: string;
  campaign_title: string;
  description: string;
  wedding_date: string | null;
  venue: string | null;
  target_amount_paise: number | null;
  upi_id: string;
  qr_image_url: string | null;
  min_amount_paise: number;
  max_amount_paise: number;
  suggested_amounts_paise: number[];
  is_active: boolean;
  contributions_enabled: boolean;
  public_wishes: boolean;
  contact_info: string | null;
  created_at: Date;
  updated_at: Date;
}

const CampaignSchema = new Schema<CampaignDoc>(
  {
    slug: { type: String, default: "main", unique: true },
    couple_names: { type: String, required: true },
    campaign_title: { type: String, default: "" },
    description: { type: String, default: "" },
    wedding_date: { type: String, default: null },
    venue: { type: String, default: null },
    target_amount_paise: { type: Number, default: null },
    upi_id: { type: String, default: "" },
    qr_image_url: { type: String, default: null },
    min_amount_paise: { type: Number, required: true },
    max_amount_paise: { type: Number, required: true },
    suggested_amounts_paise: { type: [Number], default: [] },
    is_active: { type: Boolean, default: true },
    contributions_enabled: { type: Boolean, default: true },
    public_wishes: { type: Boolean, default: true },
    contact_info: { type: String, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "campaigns" },
);

export const Campaign: Model<CampaignDoc> =
  (models.Campaign as Model<CampaignDoc>) || model<CampaignDoc>("Campaign", CampaignSchema);
