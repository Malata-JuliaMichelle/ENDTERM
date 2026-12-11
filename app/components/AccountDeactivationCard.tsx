"use client";

import React, { useState } from "react";

interface AccountDeactivationCardProps {
  accountName: string;
  accountEmail: string;
  roleLabel: string;
  onConfirmDeactivate: (reason: string) => void;
}

export default function AccountDeactivationCard({
  accountName,
  accountEmail,
  roleLabel,
  onConfirmDeactivate,
}: AccountDeactivationCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleOpen = () => {
    setAcknowledged(false);
    setConfirmPhrase("");
    setReason("");
    setError(null);
    setModalOpen(true);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acknowledged) {
      setError("Please confirm that you understand the deactivation warnings.");
      return;
    }
    if (confirmPhrase.trim().toUpperCase() !== "DEACTIVATE") {
      setError('Please type "DEACTIVATE" to confirm account deactivation.');
      return;
    }
    setModalOpen(false);
    onConfirmDeactivate(reason.trim() || "User requested account deactivation.");
  };

  return (
    <>
      <div className="rounded-[18px] border border-red-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-red-700">
              <span>Account Security Warning</span>
            </div>
            <h3 className="text-[16px] font-bold text-[#162338]">
              Deactivate Account
            </h3>
            <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
              Temporarily or permanently suspend your{" "}
              <strong className="text-[#162338]">{roleLabel}</strong> portal
              access for{" "}
              <strong className="text-[#162338]">{accountEmail}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpen}
            className="shrink-0 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 px-4 py-2.5 text-xs font-bold text-red-700 transition-colors cursor-pointer"
          >
            Deactivate Account
          </button>
        </div>

        <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-4 text-xs text-amber-950 space-y-1.5">
          <p className="font-bold text-amber-900">
            Before deactivating your account, please note:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[11.5px] text-amber-900/90">
            <li>
              You will be signed out immediately and will no longer be able to
              log in to the JDJS University School Repair System.
            </li>
            <li>
              Email notifications, status alerts, and active task assignments
              for this account will be paused.
            </li>
            <li>
              Historical repair reports and activity logs are preserved for
              university audit compliance, and reactivation requires a System
              Administrator.
            </li>
          </ul>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="inline-block rounded-md bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
                  Irreversible Session Action
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#162338]">
                  Confirm Account Deactivation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirm} className="mt-4 space-y-4">
              <div className="rounded-xl border border-red-200 bg-red-50/80 p-3.5 text-xs text-red-900 space-y-1.5">
                <p className="font-bold">
                  Warning for {accountName} ({accountEmail}):
                </p>
                <p className="text-[11.5px] leading-relaxed">
                  Deactivating this {roleLabel} account immediately revokes
                  portal login access, pauses all notifications, and requires
                  administrator approval to restore.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Reason for Deactivation (Optional)
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Graduated, transferred department, or end of term"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Type <span className="font-mono text-red-700">DEACTIVATE</span>{" "}
                  to confirm
                </label>
                <input
                  type="text"
                  value={confirmPhrase}
                  onChange={(e) => {
                    setConfirmPhrase(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="DEACTIVATE"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3.5 font-mono text-xs text-slate-800 focus:border-red-500 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => {
                    setAcknowledged(e.target.checked);
                    if (error) setError(null);
                  }}
                  className="mt-0.5 h-4 w-4 accent-red-600 rounded cursor-pointer"
                />
                <span className="text-[11.5px] text-slate-700 leading-snug">
                  I understand that my account will be deactivated immediately
                  and I will need an administrator to reactivate it.
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
                >
                  Yes, Deactivate Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
