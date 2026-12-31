import { describe, expect, it } from "vitest";
import { buildReportRows } from "@/lib/report-data";

describe("saved-record report calculations", () => {
  it("groups real campaign budgets and spend by status", () => {
    const rows = buildReportRows(
      "campaigns",
      [
        { name: "Launch", status: "active", budget: 1200, spent: 400 },
        { name: "Creator push", status: "active", budget: 800, spent: 200 },
        { name: "Archive", status: "completed", budget: 500, spent: 500 },
      ],
      ["campaign_status"],
      ["campaign_count", "budget", "spent"],
    );
    expect(rows).toEqual([
      { campaign_status: "active", campaign_count: 2, budget: 2000, spent: 600 },
      { campaign_status: "completed", campaign_count: 1, budget: 500, spent: 500 },
    ]);
  });

  it("calculates application counts and audience totals by stage", () => {
    const rows = buildReportRows(
      "applications",
      [
        { stage: "submitted", followers: 3000, risk_score: 10 },
        { stage: "submitted", followers: 7000, risk_score: 30 },
        { stage: "approved", followers: 5000, risk_score: 20 },
      ],
      ["stage"],
      ["application_count", "followers", "average_followers", "average_risk"],
    );
    expect(rows).toEqual([
      { stage: "submitted", application_count: 2, followers: 10000, average_followers: 5000, average_risk: 20 },
      { stage: "approved", application_count: 1, followers: 5000, average_followers: 5000, average_risk: 20 },
    ]);
  });

  it("separates paid and pending payout amounts by status", () => {
    const rows = buildReportRows(
      "payouts",
      [
        { status: "paid", amount: 125, currency: "USD" },
        { status: "paid", amount: 75, currency: "USD" },
        { status: "pending", amount: 50, currency: "USD" },
      ],
      ["payout_status", "currency"],
      ["payout_count", "payout_amount", "paid_amount", "pending_amount"],
    );
    expect(rows).toEqual([
      { payout_status: "paid", currency: "USD", payout_count: 2, payout_amount: 200, paid_amount: 200, pending_amount: 0 },
      { payout_status: "pending", currency: "USD", payout_count: 1, payout_amount: 50, paid_amount: 0, pending_amount: 50 },
    ]);
  });

  it("does not calculate an empty or cross-source report composition", () => {
    expect(buildReportRows("campaigns", [], ["campaign"], ["budget"])).toEqual([]);
    expect(buildReportRows("campaigns", [{ budget: 10 }], ["country"], ["budget"])).toEqual([]);
  });
});