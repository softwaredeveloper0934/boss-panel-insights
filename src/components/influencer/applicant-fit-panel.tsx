import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, ChevronDown, LoaderCircle, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRecords, type AnyRow } from "@/lib/use-records";
import { rankApplicants, type ApplicantFitRanking } from "@/lib/applicant-fit.functions";

type Props = { applicants: AnyRow[] };

export function ApplicantFitPanel({ applicants }: Props) {
  const campaignApi = useRecords("campaigns");
  const rank = useServerFn(rankApplicants);
  const [campaignId, setCampaignId] = useState("");
  const [brief, setBrief] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rankings, setRankings] = useState<ApplicantFitRanking[]>([]);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  const selectedApplicants = useMemo(
    () => applicants.filter((row) => selectedIds.includes(String(row["id"]))),
    [applicants, selectedIds],
  );
  const applicantById = useMemo(
    () => new Map(applicants.map((row) => [String(row["id"]), row])),
    [applicants],
  );

  const selectCampaign = (id: string) => {
    setCampaignId(id);
    const campaign = campaignApi.rows.find((row) => row["id"] === id);
    setBrief(id ? String(campaign?.["brief"] ?? "") : "");
    setRankings([]);
    setError("");
  };

  const toggleApplicant = (id: string) => {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
    setRankings([]);
    setError("");
  };

  const runRanking = async () => {
    setError("");
    setRankings([]);
    setRunning(true);
    try {
      const result = await rank({
        data: {
          brief,
          applicants: selectedApplicants.map((row) => ({
            id: String(row["id"]),
            name: String(row["full_name"] ?? ""),
            handle: String(row["handle"] ?? ""),
            platform: String(row["platform"] ?? ""),
            country: String(row["country"] ?? ""),
            followers: Number(row["followers"] ?? 0),
            categories: Array.isArray(row["categories"]) ? row["categories"].map(String) : [],
          })),
        },
      });
      if (!result.ok) {
        setError(result.error);
      } else {
        setRankings(result.rankings);
      }
    } catch {
      setError("The ranking service could not complete this request. Your brief and selection are still here; try again.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="space-y-4" aria-label="AI applicant fit ranking">
      <div className="rounded-md border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">Applicant fit ranking</h2>
              <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-muted-foreground">
                Compare saved application profiles against a campaign brief. Scores include evidence-based reasons and watchouts.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] text-muted-foreground">
            <Users className="h-3 w-3" /> {selectedApplicants.length} selected
          </span>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(220px,0.7fr)_minmax(0,1.3fr)]">
          <label className="grid content-start gap-1.5">
            <span className="text-[11.5px] font-medium text-muted-foreground">Campaign brief source</span>
            <span className="relative">
              <select
                aria-label="Campaign brief source"
                value={campaignId}
                onChange={(event) => selectCampaign(event.target.value)}
                className="h-9 w-full appearance-none rounded-md border border-border bg-background px-3 pr-9 text-[12.5px] text-foreground outline-none focus:border-ring"
              >
                <option value="">Write a brief</option>
                {campaignApi.rows.map((campaign) => (
                  <option key={String(campaign["id"])} value={String(campaign["id"])}>
                    {String(campaign["name"])}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </span>
            <span className="text-[11px] text-muted-foreground">
              {campaignApi.loading ? "Loading saved campaigns…" : campaignApi.rows.length ? "Choose a saved campaign or enter a brief." : "No saved campaign briefs; enter one below."}
            </span>
          </label>

          <label className="grid gap-1.5">
            <span className="text-[11.5px] font-medium text-muted-foreground">Campaign brief</span>
            <textarea
              value={brief}
              onChange={(event) => {
                setBrief(event.target.value);
                setRankings([]);
                setError("");
              }}
              maxLength={8000}
              rows={5}
              placeholder="Describe the campaign, audience, required platforms, creator categories, target regions, and any minimum reach or engagement requirements."
              className="w-full resize-y rounded-md border border-border bg-background px-3 py-2.5 text-[12.5px] leading-5 text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
            />
            <span className="text-right text-[11px] text-muted-foreground">{brief.length.toLocaleString()} / 8,000</span>
          </label>
        </div>
      </div>

      <div className="rounded-md border border-border bg-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-3 py-2.5">
          <div>
            <h3 className="text-[12.5px] font-semibold text-foreground">Application profiles</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Only selected, saved applications are sent for ranking.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedIds(applicants.map((row) => String(row["id"])));
                setRankings([]);
              }}
              disabled={!applicants.length || running}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedIds([]);
                setRankings([]);
              }}
              disabled={!selectedIds.length || running}
            >
              Clear
            </Button>
          </div>
        </div>

        {applicants.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Users className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-2 text-[12.5px] font-medium text-foreground">No applicant profiles to rank</p>
            <p className="mt-1 text-[12px] text-muted-foreground">Saved applications will appear here when they are submitted.</p>
          </div>
        ) : (
          <div className="max-h-[430px] divide-y divide-border overflow-y-auto">
            {applicants.map((applicant) => {
              const id = String(applicant["id"]);
              const checked = selectedIds.includes(id);
              const categories = Array.isArray(applicant["categories"]) ? applicant["categories"].map(String) : [];
              return (
                <label key={id} className="flex cursor-pointer items-start gap-3 px-3 py-3 hover:bg-muted/40">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={running}
                    onChange={() => toggleApplicant(id)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-[12.5px] font-semibold text-foreground">{String(applicant["full_name"] ?? "Unnamed applicant")}</span>
                      <span className="text-[11.5px] text-muted-foreground">@{String(applicant["handle"] ?? "")}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      {String(applicant["platform"] || "Platform not set")}
                      {String(applicant["country"] || "Country not set")}
                      {Number(applicant["followers"] ?? 0).toLocaleString()} followers
                    </span>
                    {categories.length ? (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {categories.map((category) => (
                          <span key={category} className="rounded border border-border bg-background px-1.5 py-0.5 text-[10.5px] text-muted-foreground">{category}</span>
                        ))}
                      </span>
                    ) : null}
                  </span>
                  {checked ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                </label>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted px-3 py-3">
          <span className="text-[11.5px] text-muted-foreground">Ranking is advisory; review the cited profile details before deciding.</span>
          <Button
            type="button"
            onClick={() => void runRanking()}
            disabled={running || brief.trim().length < 20 || selectedApplicants.length === 0 || selectedApplicants.length > 50}
          >
            {running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {running ? "Ranking applicants…" : "Rank selected"}
          </Button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-[12.5px] text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      ) : null}

      {rankings.length ? (
        <section aria-label="Applicant fit results" className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-foreground">Fit results</h3>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{rankings.length} profiles ranked against this brief.</p>
            </div>
          </div>
          {rankings.map((ranking, index) => {
            const applicant = applicantById.get(ranking.applicant_id);
            if (!applicant) return null;
            return (
              <article key={ranking.applicant_id} className="rounded-md border border-border bg-surface p-3 sm:p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border bg-surface-muted text-[11px] font-semibold text-muted-foreground">#{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h4 className="truncate text-[13px] font-semibold text-foreground">{String(applicant["full_name"] ?? "Unnamed applicant")}</h4>
                      <span className="text-[11.5px] text-muted-foreground">@{String(applicant["handle"] ?? "")}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {String(applicant["platform"] || "Platform not set")} · {Number(applicant["followers"] ?? 0).toLocaleString()} followers
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[20px] font-semibold leading-none tabular-nums text-foreground">{ranking.score}</div>
                    <div className="mt-1 text-[10.5px] uppercase text-muted-foreground">fit score</div>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[10.5px] font-semibold uppercase text-muted-foreground">Why this fits</div>
                    <ul className="space-y-1">
                      {ranking.fit_reasons.map((reason) => <li key={reason} className="flex gap-2 text-[12px] leading-5 text-foreground"><Check className="mt-1 h-3 w-3 shrink-0 text-success" />{reason}</li>)}
                    </ul>
                  </div>
                  {ranking.watchouts.length ? (
                    <div>
                      <div className="mb-1 text-[10.5px] font-semibold uppercase text-muted-foreground">Review</div>
                      <ul className="space-y-1">
                        {ranking.watchouts.map((watchout) => <li key={watchout} className="flex gap-2 text-[12px] leading-5 text-muted-foreground"><AlertTriangle className="mt-1 h-3 w-3 shrink-0 text-warning" />{watchout}</li>)}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>
      ) : null}
    </section>
  );
}