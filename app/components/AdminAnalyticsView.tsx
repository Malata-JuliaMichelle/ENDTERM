"use client";

import React, { useMemo, useState } from "react";
import {
  AdminRepairRequest,
  CampusLocationCard,
  MaintenanceStaffMember,
} from "../types/admin";
import CustomDropdown from "./CustomDropdown";

interface AdminAnalyticsViewProps {
  repairRequests: AdminRepairRequest[];
  staffList: MaintenanceStaffMember[];
  locations: CampusLocationCard[];
  todayIso: string;
  onSelectRequest: (req: AdminRepairRequest) => void;
}

export default function AdminAnalyticsView({
  repairRequests,
  staffList,
  locations,
  todayIso,
  onSelectRequest,
}: AdminAnalyticsViewProps) {
  const [dateRange, setDateRange] = useState("All time");
  const [buildingFilter, setBuildingFilter] = useState("All buildings");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [staffFilter, setStaffFilter] = useState("All personnel");

  const filteredRequests = useMemo(() => {
    const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
    return repairRequests.filter((req) => {
      if (req.archived) return false;
      if (buildingFilter !== "All buildings" && req.location !== buildingFilter) {
        return false;
      }
      if (statusFilter !== "All statuses" && req.status !== statusFilter) {
        return false;
      }
      if (
        staffFilter !== "All personnel" &&
        req.assignedStaff !== staffFilter
      ) {
        return false;
      }
      if (dateRange !== "All time" && req.submittedDateIso) {
        const subMs = new Date(`${req.submittedDateIso}T00:00:00Z`).getTime();
        const diffDays = (todayMs - subMs) / (1000 * 60 * 60 * 24);
        if (dateRange === "Last 7 days" && diffDays > 7) return false;
        if (dateRange === "Last 30 days" && diffDays > 30) return false;
      }
      return true;
    });
  }, [
    repairRequests,
    buildingFilter,
    statusFilter,
    staffFilter,
    dateRange,
    todayIso,
  ]);

  // 1. Requests per month
  const requestsPerMonth = useMemo(() => {
    const counts = new Map<string, number>();
    filteredRequests.forEach((r) => {
      const month = r.submittedDateIso
        ? r.submittedDateIso.slice(0, 7)
        : "2026-12";
      counts.set(month, (counts.get(month) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
  }, [filteredRequests]);

  const maxMonthCount = Math.max(
    1,
    ...requestsPerMonth.map((m) => m.count)
  );

  // 2. Completed vs Pending / Active
  const completionSplit = useMemo(() => {
    const completed = filteredRequests.filter(
      (r) => r.status === "Completed"
    ).length;
    const pending = filteredRequests.filter(
      (r) => r.status === "Pending"
    ).length;
    const activeInFlow = filteredRequests.filter(
      (r) =>
        r.status === "Approved" ||
        r.status === "Assigned" ||
        r.status === "In Progress" ||
        r.status === "On Hold"
    ).length;
    const rejected = filteredRequests.filter(
      (r) => r.status === "Rejected"
    ).length;
    const total = Math.max(1, filteredRequests.length);
    return { completed, pending, activeInFlow, rejected, total };
  }, [filteredRequests]);

  // 3. Requests by building
  const byBuilding = useMemo(() => {
    const map = new Map<string, number>();
    filteredRequests.forEach((r) => {
      map.set(r.location, (map.get(r.location) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([building, count]) => ({ building, count }));
  }, [filteredRequests]);

  const maxBuildingCount = Math.max(1, ...byBuilding.map((b) => b.count));

  // 4. Most frequently reported problems (by category)
  const topProblems = useMemo(() => {
    const map = new Map<string, number>();
    filteredRequests.forEach((r) => {
      const cat = r.category || "General Maintenance";
      map.set(cat, (map.get(cat) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, count]) => ({ category, count }));
  }, [filteredRequests]);

  // 5. Average repair completion time (days)
  const avgCompletionDays = useMemo(() => {
    const durations: number[] = [];
    filteredRequests.forEach((r) => {
      if (r.status === "Completed" && r.submittedDateIso && r.completedAtIso) {
        const start = new Date(`${r.submittedDateIso}T00:00:00Z`).getTime();
        const end = new Date(`${r.completedAtIso}T00:00:00Z`).getTime();
        if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
          durations.push(Math.max(1, Math.round((end - start) / 86400000)));
        }
      }
    });
    if (durations.length === 0) return null;
    const avg = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    return avg.toFixed(1);
  }, [filteredRequests]);

  // 6. Maintenance staff performance
  const staffPerformance = useMemo(() => {
    return staffList
      .map((member) => {
        const assignedNow = filteredRequests.filter(
          (r) =>
            r.assignedStaff === member.name &&
            r.status !== "Completed" &&
            r.status !== "Rejected"
        ).length;
        const completedInRecords = filteredRequests.filter(
          (r) => r.assignedStaff === member.name && r.status === "Completed"
        ).length;
        return {
          id: member.universityId || member.id,
          name: member.name,
          specialty: member.specialty,
          assignedNow,
          completedTotal: member.completedRepairs + completedInRecords,
          accountStatus: member.accountStatus || "Active",
        };
      })
      .sort((a, b) => b.completedTotal - a.completedTotal)
      .slice(0, 8);
  }, [staffList, filteredRequests]);

  // 7. Overdue repair requests
  const overdueRequests = useMemo(() => {
    return filteredRequests.filter(
      (r) =>
        r.targetCompletionDate &&
        r.targetCompletionDate < todayIso &&
        r.status !== "Completed" &&
        r.status !== "Rejected"
    );
  }, [filteredRequests, todayIso]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl bg-white/95 backdrop-blur-sm border border-slate-200/80 px-6 py-4 shadow-2xs">
        <h1 className="text-[26px] font-bold tracking-tight text-[#162338]">
          Reports &amp; Analytics
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Operational metrics computed directly from live campus repair
          records.
        </p>
      </div>

      {/* Functional Analytics Filters */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Date Range
            </label>
            <CustomDropdown
              compact
              value={dateRange}
              onChange={setDateRange}
              options={["All time", "Last 7 days", "Last 30 days"]}
            />
          </div>
          <div>
            <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Building
            </label>
            <CustomDropdown
              compact
              value={buildingFilter}
              onChange={setBuildingFilter}
              options={["All buildings", ...locations.map((l) => l.name)]}
            />
          </div>
          <div>
            <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Repair Status
            </label>
            <CustomDropdown
              compact
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                "All statuses",
                "Pending",
                "Approved",
                "Assigned",
                "In Progress",
                "On Hold",
                "Completed",
                "Rejected",
              ]}
            />
          </div>
          <div>
            <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Maintenance Personnel
            </label>
            <CustomDropdown
              compact
              value={staffFilter}
              onChange={setStaffFilter}
              options={["All personnel", ...staffList.map((s) => s.name)]}
            />
          </div>
        </div>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Matching Records
          </p>
          <p className="mt-2 text-3xl font-bold text-[#162338]">
            {filteredRequests.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across active filter criteria
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Completed vs Pending
          </p>
          <p className="mt-2 text-3xl font-bold text-[#162338]">
            {completionSplit.completed}{" "}
            <span className="text-base font-medium text-slate-400">
              / {completionSplit.pending}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {completionSplit.activeInFlow} active in workflow ·{" "}
            {completionSplit.rejected} rejected
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Avg Completion Time
          </p>
          <p className="mt-2 text-3xl font-bold text-[#162338]">
            {avgCompletionDays ? `${avgCompletionDays}d` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            From submission to completion
          </p>
        </div>

        <div className="rounded-2xl border border-red-200/80 bg-red-50/40 p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-600">
            Overdue Repair Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-red-700">
            {overdueRequests.length}
          </p>
          <p className="mt-1 text-xs text-red-600/80">
            Past target completion date
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Volume */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-[15.5px] font-bold text-[#162338]">
            Repair Requests per Month
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Monthly submission distribution from live records
          </p>
          <div className="mt-5 space-y-3.5">
            {requestsPerMonth.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No records match the current filters.
              </p>
            ) : (
              requestsPerMonth.map((item) => (
                <div key={item.month} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[#162338]">
                      {item.month}
                    </span>
                    <span className="font-bold text-[#162338]">
                      {item.count} requests
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#162338]"
                      style={{
                        width: `${Math.round((item.count / maxMonthCount) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* By Building */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-[15.5px] font-bold text-[#162338]">
            Repair Requests by Building
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Distribution across campus buildings &amp; facilities
          </p>
          <div className="mt-5 space-y-3.5">
            {byBuilding.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No records match the current filters.
              </p>
            ) : (
              byBuilding.map((item) => (
                <div key={item.building} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#162338]">
                      {item.building}
                    </span>
                    <span className="font-bold text-[#162338]">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#d4a843]"
                      style={{
                        width: `${Math.round((item.count / maxBuildingCount) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Frequently Reported Problems & Overdue List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-[15.5px] font-bold text-[#162338]">
            Most Frequently Reported Problems
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Ranked by issue category
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {topProblems.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No categories found.
              </p>
            ) : (
              topProblems.map((prob, idx) => (
                <div
                  key={prob.category}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#eaf0f6] font-bold text-[#162338]">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-[#162338]">
                      {prob.category}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                    {prob.count} reports
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="text-[15.5px] font-bold text-[#162338]">
            Overdue Repair Requests
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tasks past their target completion date
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {overdueRequests.length === 0 ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 rounded-xl py-4 text-center font-medium">
                No overdue repairs under the current filters.
              </p>
            ) : (
              overdueRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#162338] truncate">
                      {req.id} · {req.title}
                    </p>
                    <p className="text-[11px] text-red-600">
                      Target: {req.targetCompletionDate} · Assigned:{" "}
                      {req.assignedStaff}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRequest(req)}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#162338] hover:bg-slate-50 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Maintenance Staff Performance Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-[15.5px] font-bold text-[#162338]">
            Maintenance Staff Performance
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Active workload and lifetime completed repairs per technician
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 pl-6 pr-4">UNIVERSITY ID</th>
                <th className="py-3 px-4">TECHNICIAN</th>
                <th className="py-3 px-4">SPECIALIZATION</th>
                <th className="py-3 px-4">ACTIVE TASKS</th>
                <th className="py-3 pl-4 pr-6 text-right">COMPLETED REPAIRS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {staffPerformance.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pl-6 pr-4 font-mono text-slate-500">
                    {st.id}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#162338]">
                    {st.name}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{st.specialty}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                        st.assignedNow >= 3
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {st.assignedNow} active
                    </span>
                  </td>
                  <td className="py-3 pl-4 pr-6 text-right font-bold text-emerald-700">
                    {st.completedTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
