import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader } from "../../components/ui/Surface";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface ReportPayload {
  reportType: string;
  title: string;
  generatedAt: string;
  metricDefinitions: Record<string, string>;
  headers: string[];
  rows: Array<Array<string | number>>;
}

interface ReportOption {
  id: string;
  label: string;
  roles: string[];
}

const REPORT_OPTIONS: ReportOption[] = [
  { id: "attendance-student", label: "Student attendance", roles: ["administrator", "principal", "hod", "teacher", "student", "parent"] },
  { id: "attendance-group", label: "Class / batch attendance", roles: ["administrator", "principal", "hod", "teacher"] },
  { id: "results-published", label: "Published results", roles: ["administrator", "principal", "hod", "teacher", "student", "parent"] },
  { id: "performance-group", label: "Group published performance", roles: ["administrator", "principal", "hod", "teacher"] },
  { id: "assignments", label: "Assignment completion", roles: ["administrator", "principal", "hod", "teacher"] },
  { id: "leaves", label: "Leave management", roles: ["administrator", "principal", "hod", "teacher", "student", "parent"] },
  { id: "institution-summary", label: "Institutional summary", roles: ["administrator", "principal"] }
];

export function ReportsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const available = REPORT_OPTIONS.filter((opt) =>
    user?.roles.some((r) => opt.roles.includes(r))
  );
  const [reportType, setReportType] = useState(available[0]?.id ?? "attendance-student");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);

  const queryParams = new URLSearchParams();
  if (from) queryParams.set("from", from);
  if (to) queryParams.set("to", to);
  const qs = queryParams.toString();

  const report = useQuery({
    queryKey: ["v1", "reports", reportType, from, to],
    queryFn: () => apiV1<ReportPayload>(`/reports/${reportType}${qs ? `?${qs}` : ""}`)
  });

  const handleDownloadCsv = async () => {
    setExporting(true);
    try {
      const base = import.meta.env.VITE_API_V1_URL || "/api/v1";
      const csvParams = new URLSearchParams(queryParams);
      csvParams.set("format", "csv");
      const res = await fetch(`${base}/reports/${reportType}?${csvParams.toString()}`, {
        credentials: "include"
      });
      if (!res.ok) throw new Error("Unable to export CSV report.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `scholia-${reportType}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify("CSV exported with formula-injection protection.", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Academic reports
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Role-scoped reports with CSV formula-injection neutralization and print-ready layout.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print / PDF
          </Button>
          <Button size="sm" disabled={exporting || report.isLoading} onClick={() => void handleDownloadCsv()}>
            <Download className="w-4 h-4" aria-hidden="true" />
            {exporting ? "Exporting..." : "Download CSV"}
          </Button>
        </div>
      </div>

      <Card className="print:hidden">
        <CardContent className="grid sm:grid-cols-3 gap-4">
          <Field label="Report type" htmlFor="rep-type">
            <select
              id="rep-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full min-h-[42px] rounded-[var(--radius-md)] border border-border bg-bg px-3 text-[0.9rem] text-text"
            >
              {available.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From date (optional)" htmlFor="rep-from">
            <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To date (optional)" htmlFor="rep-to">
            <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <Card className="print:border-0 print:shadow-none">
        <CardHeader>
          <div>
            <h2 className="font-display text-[1.3rem] font-medium">{report.data?.title ?? "Report preview"}</h2>
            {report.data?.generatedAt && (
              <p className="text-[0.8rem] text-text-muted m-0">
                Generated {new Date(report.data.generatedAt).toLocaleString()}
              </p>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {report.isLoading ? (
            <div className="p-6"><Skeleton className="h-48 w-full" /></div>
          ) : report.isError ? (
            <div role="alert" className="p-6 text-danger text-[0.9rem]">{(report.error as Error).message}</div>
          ) : !report.data || report.data.rows.length === 0 ? (
            <EmptyState
              title="No matching records"
              description="Try widening the date range or wait for academic activity to be recorded and published."
            />
          ) : (
            <div className="table-scroll">
              <table className="w-full border-collapse text-left text-[0.875rem]">
                <caption className="visually-hidden">{report.data.title}</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    {report.data.headers.map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 text-[0.76rem] uppercase tracking-[0.06em] text-text-muted font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.data.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-border-subtle last:border-b-0">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 text-text tabular-nums whitespace-nowrap">
                          {cell === "" ? "—" : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {report.data?.metricDefinitions && (
        <p className="text-[0.78rem] text-text-subtle leading-relaxed m-0">
          <strong>Metric definitions:</strong> {report.data.metricDefinitions.attendanceRate}{" "}
          {report.data.metricDefinitions.publishedPerformance}
        </p>
      )}
    </div>
  );
}
