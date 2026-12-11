export type PaymentStatus = "pending" | "verified" | "rejected" | "refunded";
export type AdminRole = "super_admin" | "admin";

export interface PublicCampaign {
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
  accepting_contributions: boolean;
  public_wishes: boolean;
  contact_info: string | null;
}

export interface PublicStats {
  total_raised_paise: number;
  verified_count: number;
  unique_named_contributors: number;
  anonymous_count: number;
  target_amount_paise: number | null;
  percent: number | null;
  target_reached: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  donor_name: string;
  total_paise: number;
  contributions: number;
}

export interface LeaderboardPage {
  entries: LeaderboardEntry[];
  total_entries: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export interface RecentContribution {
  id: string;
  donor_name: string; // "Anonymous" for anonymous donations
  is_anonymous: boolean;
  amount_paise: number;
  message: string | null;
  verified_at: string;
}

export interface AdminSession {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export interface AdminDonation {
  id: string;
  donation_id: string;
  donor_name: string | null;
  donor_identity: string | null;
  is_anonymous: boolean;
  amount_paise: number;
  message: string | null;
  message_public: boolean;
  transaction_reference: string;
  payment_status: PaymentStatus;
  admin_note: string | null;
  rejection_reason: string | null;
  refund_reason: string | null;
  verified_by_name: string | null;
  verified_at: string | null;
  created_at: string;
}
