import { asNumber, type AnyRow } from "@/lib/use-records";

export type ReportSource = "campaigns" | "applications" | "payouts";
export type ReportField = {
  id: string;
  label: string;
  kind: "metric" | "dimension";
  group: string;
  source: ReportSource;
};
export type ReportTemplate = {
  key: string;
  label: string;
  source: ReportSource;
  metrics: string[];
  dimensions: string[];
};
export type ReportRow = Record<string, string | number>;

export const REPORT_SOURCES: { id: ReportSource; label: string }[] = [
  { id: "campaigns", label: "Campaigns" },
  { id: "applications", label: "Applications" },
  { id: "payouts", label: "Payouts" },
];

export const REPORT_FIELDS: ReportField[] = [
  { id: "campaign_count", label: "Campaigns", kind: "metric", group: "Volume", source: "campaigns" },
  { id: "budget", label: "Budget allocated", kind: "metric", group: "Spend", source: "campaigns" },
  { id: "spent", label: "Budget spent", kind: "metric", group: "Spend", source: "campaigns" },
  { id: "campaign", label: "Campaign", kind: "dimension", group: "Campaigns", source: "campaigns" },
  { id: "brand", label: "Brand", kind: "dimension", group: "Campaigns", source: "campaigns" },
  { id: "objective", label: "Objective", kind: "dimension", group: "Campaigns", source: "campaigns" },
  { id: "campaign_status", label: "Status", kind: "dimension", group: "Lifecycle", source: "campaigns" },
  { id: "start_month", label: "Start month", kind: "dimension", group: "Time", source: "campaigns" },
  { id: "application_count", label: "Applications", kind: "metric", group: "Volume", source: "applications" },
  { id: "followers", label: "Applicant followers", kind: "metric", group: "Audience", source: "applications" },
  { id: "average_followers", label: "Average followers", kind: "metric", group: "Audience", source: "applications" },
  { id: "average_risk", label: "Average risk score", kind: "metric", group: "Review", source: "applications" },
  { id: "applicant", label: "Applicant", kind: "dimension", group: "Applicants", source: "applications" },
  { id: "platform", label: "Platform", kind: "dimension", group: "Applicants", source: "applications" },
  { id: "country", label: "Country", kind: "dimension", group: "Audience", source: "applications" },
  { id: "stage", label: "Stage", kind: "dimension", group: "Lifecycle", source: "applications" },
  { id: "application_source", label: "Source", kind: "dimension", group: "Lifecycle", source: "applications" },
  { id: "submitted_month", label: "Submitted month", kind: "dimension", group: "Time", source: "applications" },
  { id: "payout_count", label: "Payouts", kind: "metric", group: "Volume", source: "payouts" },
  { id: "payout_amount", label: "Payout amount", kind: "metric", group: "Amount", source: "payouts" },
  { id: "paid_amount", label: "Paid amount", kind: "metric", group: "Amount", source: "payouts" },
  { id: "pending_amount", label: "Pending amount", kind: "metric", group: "Amount", source: "payouts" },
  { id: "payout_status", label: "Status", kind: "dimension", group: "Payouts", source: "payouts" },
  { id: "method", label: "Method", kind: "dimension", group: "Payouts", source: "payouts" },
  { id: "currency", label: "Currency", kind: "dimension", group: "Payouts", source: "payouts" },
  { id: "period", label: "Period", kind: "dimension", group: "Time", source: "payouts" },
  { id: "paid_month", label: "Paid month", kind: "dimension", group: "Time", source: "payouts" },
];

export const REPORT_TEMPLATES: ReportTemplate[] = [
  { key: "campaign-budget", label: "Campaign budget", source: "campaigns", metrics: ["campaign_count", "budget", "spent"], dimensions: ["campaign", "campaign_status"] },
  { key: "campaign-objective", label: "Spend by objective", source: "campaigns", metrics: ["budget", "spent"], dimensions: ["objective", "brand"] },
  { key: "application-review", label: "Application review", source: "applications", metrics: ["application_count", "average_risk"], dimensions: ["stage", "platform"] },
  { key: "applicant-audience", label: "Applicant audience", source: "applications", metrics: ["application_count", "followers", "average_followers"], dimensions: ["country", "platform"] },
  { key: "payout-status", label: "Payout status", source: "payouts", metrics: ["payout_count", "payout_amount", "paid_amount", "pending_amount"], dimensions: ["payout_status", "currency"] },
  { key: "payout-period", label: "Payouts by period", source: "payouts", metrics: ["payout_count", "payout_amount"], dimensions: ["period", "method"] },
];

function valueFor(id: string, row: AnyRow): string | number {
  switch (id) {
    case "campaign_count":
    case "application_count":
    case "payout_count":
      return 1;
    case "budget":
      return asNumber(row["budget"]);
    case "spent":
      return asNumber(row["spent"]);
    case "followers":
      return asNumber(row["followers"]);
    case "average_followers":
      return asNumber(row["followers"]);
    case "average_risk":
      return asNumber(row["risk_score"]);
    case "payout_amount":
      return asNumber(row["amount"]);
    case "paid_amount":
      return row["status"] === "paid" ? asNumber(row["amount"]) : 0;
    case "pending_amount":
      return row["status"] === "pending" ? asNumber(row["amount"]) : 0;
    case "campaign":
      return String(row["name"] ?? "Not set");
    case "brand":
      return String(row["brand_name"] ?? "Not set");
    case "objective":
      return String(row["objective"] ?? "Not set");
    case "campaign_status":
    case "payout_status":
      return String(row["status"] ?? "Not set");
    case "start_month":
      return monthOf(row["start_date"]);
    case "applicant":
      return String(row["full_name"] ?? "Not set");
    case "platform":
      return String(row["platform"] ?? "Not set");
    case "country":
      return String(row["country"] ?? "Not set");
    case "stage":
      return String(row["stage"] ?? "Not set");
    case "application_source":
      return String(row["source"] ?? "Not set");
    case "submitted_month":
      return monthOf(row["created_at"]);
    case "method":
      return String(row["method"] ?? "Not set");
    case "currency":
      return String(row["currency"] ?? "Not set");
    case "period":
      return String(row["period"] ?? "Not set");
    case "paid_month":
      return monthOf(row["paid_at"]);
    default:
      return "Not set";
  }
}

function monthOf(value: unknown): string {
  return value ? String(value).slice(0, 7) : "Not set";
}

export function buildReportRows(
  source: ReportSource,
  records: AnyRow[],
  dimensionIds: string[],
  metricIds: string[],
): ReportRow[] {
  const allowedIds = new Set(REPORT_FIELDS.filter((field) => field.source === source).map((field) => field.id));
  if (
    dimensionIds.length === 0 ||
    metricIds.length === 0 ||
    [...dimensionIds, ...metricIds].some((id) => !allowedIds.has(id))
  ) {
    return [];
  }

  const groups = new Map<string, { dimensions: ReportRow; values: Map<string, { total: number; count: number }> }>();
  for (const record of records) {
    const dimensions = Object.fromEntries(dimensionIds.map((id) => [id, valueFor(id, record)]));
    const key = JSON.stringify(dimensionIds.map((id) => dimensions[id]));
    let group = groups.get(key);
    if (!group) {
      group = { dimensions, values: new Map() };
      groups.set(key, group);
    }
    for (const id of metricIds) {
      const current = group.values.get(id) ?? { total: 0, count: 0 };
      current.total += Number(valueFor(id, record));
      current.count += 1;
      group.values.set(id, current);
    }
  }

  return [...groups.values()].map(({ dimensions, values }) => {
    const result: ReportRow = { ...dimensions };
    for (const id of metricIds) {
      const aggregate = values.get(id) ?? { total: 0, count: 0 };
      result[id] = id === "average_followers" || id === "average_risk"
        ? (aggregate.count ? aggregate.total / aggregate.count : 0)
        : aggregate.total;
    }
    return result;
  });
}

export function formatReportValue(id: string, value: string | number): string {
  if (["budget", "spent", "payout_amount", "paid_amount", "pending_amount"].includes(id)) {
    return `$${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
  if (typeof value === "number") {
    return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return value;
}