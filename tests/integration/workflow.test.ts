import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDb, stopTestDb, resetDb } from "./db-helper";

let available = false;
beforeAll(async () => {
  available = await startTestDb();
});
afterAll(async () => {
  if (available) await stopTestDb();
});
beforeEach(async () => {
  if (available) await resetDb();
});

const run = (name: string, fn: () => Promise<void>) =>
  it(name, async (ctx) => {
    if (!available) return ctx.skip();
    await fn();
  });

let n = 0;
async function setup() {
  const { donationInputSchema } = await import("@/lib/validation");
  const svc = await import("@/services/donations");
  const lb = await import("@/services/leaderboard");
  const { getCampaignDoc } = await import("@/services/campaign");
  const { createAdmin } = await import("@/services/admins");
  const { AuditLog } = await import("@/models");
  const campaign = await getCampaignDoc();
  const admin = await createAdmin({ name: "Couple", email: `a${++n}@x.com`, password: "password-1234", role: "admin" }, null);
  const superAdmin = await createAdmin({ name: "Root", email: `s${n}@x.com`, password: "password-1234", role: "super_admin" }, null);
  const submit = async (o: { name?: string; amount: string; ref?: string; anon?: boolean; key?: string }) =>
    svc.createDonation(
      donationInputSchema.parse({
        is_anonymous: !!o.anon,
        ...(o.anon ? {} : { donor_name: o.name }),
        amount: o.amount,
        transaction_reference: o.ref ?? `UTR${String(++n).padStart(9, "0")}`,
        idempotency_key: o.key ?? `key${String(++n).padStart(20, "0")}`,
      }),
      campaign,
    );
  const find = async (donation_id: string) => {
    const { Donation } = await import("@/models");
    return (await Donation.findOne({ donation_id }).lean())!;
  };
  const adm = { id: String(admin._id), role: "admin" as const };
  const sup = { id: String(superAdmin._id), role: "super_admin" as const };
  return { svc, lb, submit, find, adm, sup, AuditLog, campaign };
}

describe("donation lifecycle", () => {
  run("new donations start pending and are invisible publicly", async () => {
    const { submit, lb } = await setup();
    const d = await submit({ name: "Rahul Sharma", amount: "5000" });
    expect(d.payment_status).toBe("pending");
    expect(d.donation_id).toMatch(/^DON-\d{4}-\d{6}$/);
    const stats = await lb.getPublicStats();
    expect(stats.total_raised_paise).toBe(0);
    expect((await lb.getLeaderboard()).entries).toHaveLength(0);
    expect(await lb.getRecentContributions()).toHaveLength(0);
  });

  run("duplicate transaction reference is rejected; same idempotency key returns original", async () => {
    const { submit } = await setup();
    const a = await submit({ name: "A One", amount: "100", ref: "UTRDUP000001", key: "k".repeat(20) });
    await expect(submit({ name: "B Two", amount: "100", ref: "UTRDUP000001" })).rejects.toMatchObject({ status: 409 });
    const again = await submit({ name: "A One", amount: "100", ref: "UTRDUP000001", key: "k".repeat(20) });
    expect(again.donation_id).toBe(a.donation_id);
    expect(again.duplicate_request).toBe(true);
  });

  run("enforces min/max and closed campaign on the server", async () => {
    const { submit, campaign, svc } = await setup();
    await expect(submit({ name: "Cheap", amount: "1" })).rejects.toMatchObject({ status: 400 });
    await expect(submit({ name: "Huge", amount: "99999999" })).rejects.toMatchObject({ status: 400 });
    const { donationInputSchema } = await import("@/lib/validation");
    const input = donationInputSchema.parse({ is_anonymous: true, amount: "500", transaction_reference: "UTRCLOSED001", idempotency_key: "c".repeat(20) });
    await expect(svc.createDonation(input, { ...campaign, contributions_enabled: false })).rejects.toMatchObject({ status: 403 });
  });

  run("approve is idempotent, never double counts, and writes one audit entry", async () => {
    const { submit, svc, lb, adm, AuditLog } = await setup();
    const d = await submit({ name: "Rahul Sharma", amount: "5000" });
    const { Donation } = await import("@/models");
    const id = String((await Donation.findOne({ donation_id: d.donation_id }))!._id);
    // Two admins approving at the same time
    const [r1, r2] = await Promise.all([svc.approveDonation(id, adm), svc.approveDonation(id, adm)]);
    expect([r1.changed, r2.changed].filter(Boolean)).toHaveLength(1);
    await svc.approveDonation(id, adm);
    expect((await lb.getPublicStats()).total_raised_paise).toBe(500000);
    expect(await AuditLog.countDocuments({ action: "DONATION_APPROVED" })).toBe(1);
  });

  run("reject needs pending; rejected excluded; only super admin can re-approve", async () => {
    const { submit, svc, lb, adm, sup } = await setup();
    const { Donation } = await import("@/models");
    const d = await submit({ name: "Neha", amount: "300" });
    const id = String((await Donation.findOne({ donation_id: d.donation_id }))!._id);
    await svc.rejectDonation(id, "Not found in statement", adm);
    expect((await lb.getPublicStats()).total_raised_paise).toBe(0);
    await expect(svc.approveDonation(id, adm)).rejects.toMatchObject({ status: 409 });
    await svc.approveDonation(id, sup);
    expect((await lb.getPublicStats()).total_raised_paise).toBe(30000);
  });

  run("refund removes the donation from public totals and leaderboard", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    const d = await submit({ name: "Amit Kumar", amount: "1000" });
    const id = String((await Donation.findOne({ donation_id: d.donation_id }))!._id);
    await expect(svc.refundDonation(id, "oops", adm)).rejects.toMatchObject({ status: 409 }); // not verified yet
    await svc.approveDonation(id, adm);
    expect((await lb.getLeaderboard()).entries).toHaveLength(1);
    await svc.refundDonation(id, "Returned to donor", adm);
    expect((await lb.getPublicStats()).total_raised_paise).toBe(0);
    expect((await lb.getLeaderboard()).entries).toHaveLength(0);
    expect(await lb.getRecentContributions()).toHaveLength(0);
  });
});

describe("leaderboard", () => {
  run("aggregates named donors case-insensitively and ranks by total", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    const approve = async (d: { donation_id: string }) => svc.approveDonation(String((await Donation.findOne({ donation_id: d.donation_id }))!._id), adm);
    await approve(await submit({ name: "Rahul Sharma", amount: "1000" }));
    await approve(await submit({ name: "rahul  SHARMA", amount: "2000" }));
    await approve(await submit({ name: "Rahul Sharma", amount: "5000" }));
    await approve(await submit({ name: "Priya Shah", amount: "7000" }));
    await approve(await submit({ name: "Amit Kumar", amount: "100" }));
    const board = await lb.getLeaderboard();
    expect(board.entries.map((e) => [e.rank, e.donor_name, e.total_paise])).toEqual([
      [1, "Rahul Sharma", 800000],
      [2, "Priya Shah", 700000],
      [3, "Amit Kumar", 10000],
    ]);
    expect(board.entries[0].contributions).toBe(3);
  });

  run("anonymous gifts count toward total but never appear in named ranking or leak data", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    const d = await submit({ anon: true, amount: "2500", ref: "SECRETUTR0001" });
    await svc.approveDonation(String((await Donation.findOne({ donation_id: d.donation_id }))!._id), adm);
    const stats = await lb.getPublicStats();
    expect(stats.total_raised_paise).toBe(250000);
    expect(stats.anonymous_count).toBe(1);
    expect(stats.unique_named_contributors).toBe(0);
    expect((await lb.getLeaderboard()).entries).toHaveLength(0);
    const recent = await lb.getRecentContributions();
    expect(recent[0].donor_name).toBe("Anonymous");
    const json = JSON.stringify({ stats, recent, board: await lb.getLeaderboard() });
    expect(json).not.toContain("SECRETUTR0001");
    expect(json).not.toContain("transaction_reference");
    // Stored anonymous donation has no identity at all
    const stored = (await Donation.findOne({ donation_id: d.donation_id }).lean())!;
    expect(stored.donor_name).toBeNull();
    expect(stored.donor_name_normalized).toBeNull();
  });

  run("ties are broken by who reached the total first, deterministically", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    const approve = async (d: { donation_id: string }) => svc.approveDonation(String((await Donation.findOne({ donation_id: d.donation_id }))!._id), adm);
    await approve(await submit({ name: "Zed Late", amount: "1000" }));
    await new Promise((r) => setTimeout(r, 15));
    await approve(await submit({ name: "Aaron Early2", amount: "1000" }));
    // Zed reached 1000 first => ranks above Aaron despite alphabetical order
    const names = (await lb.getLeaderboard()).entries.map((e) => e.donor_name);
    expect(names).toEqual(["Zed Late", "Aaron Early2"]);
  });

  run("identity tag keeps two same-name donors separate", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    const a = await submit({ name: "Rahul Sharma", amount: "1000" });
    const b = await submit({ name: "Rahul Sharma", amount: "3000" });
    const idOf = async (d: { donation_id: string }) => String((await Donation.findOne({ donation_id: d.donation_id }))!._id);
    await svc.approveDonation(await idOf(a), adm);
    await svc.approveDonation(await idOf(b), adm);
    expect((await lb.getLeaderboard()).entries).toHaveLength(1);
    await svc.setDonorIdentity(await idOf(b), "cousin", adm);
    const entries = (await lb.getLeaderboard()).entries;
    expect(entries).toHaveLength(2);
    expect(entries[0].total_paise).toBe(300000);
  });

  run("paginates", async () => {
    const { submit, svc, lb, adm } = await setup();
    const { Donation } = await import("@/models");
    for (let i = 0; i < 5; i++) {
      const d = await submit({ name: `Donor Number${i}`, amount: String(100 + i) });
      await svc.approveDonation(String((await Donation.findOne({ donation_id: d.donation_id }))!._id), adm);
    }
    const p1 = await lb.getLeaderboard(1, 2);
    const p3 = await lb.getLeaderboard(3, 2);
    expect(p1.has_more).toBe(true);
    expect(p1.total_entries).toBe(5);
    expect(p3.entries).toHaveLength(1);
    expect(p3.has_more).toBe(false);
    expect(p3.entries[0].rank).toBe(5);
  });
});

describe("admin accounts & audit", () => {
  run("authenticates, rejects bad credentials, protects the last super admin", async () => {
    const { sup } = await setup();
    const a = await import("@/services/admins");
    await expect(a.authenticate("s1@x.com", "wrong-password")).rejects.toMatchObject({ status: 401 });
    await expect(a.authenticate("nobody@x.com", "password-1234")).rejects.toMatchObject({ status: 401 });
    const { Admin } = await import("@/models");
    const root = (await Admin.findOne({ role: "super_admin" }).lean())!;
    expect((await a.authenticate(root.email, "password-1234")).email).toBe(root.email);
    const actor = { id: sup.id, name: "Root", email: root.email, role: "super_admin" as const };
    await expect(a.updateAdmin(String(root._id), { is_active: false }, actor)).rejects.toMatchObject({ status: 409 });
    await expect(a.updateAdmin(String(root._id), { role: "admin" }, actor)).rejects.toMatchObject({ status: 409 });
  });

  run("couple admins cannot manage accounts", async () => {
    const { adm } = await setup();
    const a = await import("@/services/admins");
    const { Admin } = await import("@/models");
    const root = (await Admin.findOne({ role: "super_admin" }).lean())!;
    await expect(
      a.updateAdmin(String(root._id), { is_active: false }, { id: adm.id, name: "x", email: "x@x.com", role: "admin" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  run("audit log is append-only", async () => {
    const { submit, svc, adm, AuditLog } = await setup();
    const { Donation } = await import("@/models");
    const d = await submit({ name: "Audit Me", amount: "500" });
    await svc.approveDonation(String((await Donation.findOne({ donation_id: d.donation_id }))!._id), adm);
    const entry = (await AuditLog.findOne({ action: "DONATION_APPROVED" }).lean())!;
    expect(entry.details).toMatchObject({ previous_status: "pending", new_status: "verified" });
    await expect(AuditLog.updateOne({ _id: entry._id }, { $set: { action: "X" } })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/);
  });
});
