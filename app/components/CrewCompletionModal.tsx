"use client";

import React, { useRef, useState } from "react";
import {
  CREW_TODAY_ISO,
  CrewCompletionPhoto,
  CrewCompletionReport,
  CrewRepairRequest,
} from "../types/crew";

interface CrewCompletionModalProps {
  request: CrewRepairRequest;
  staffName: string;
  onClose: () => void;
  onSubmitReport: (requestId: string, report: CrewCompletionReport) => void;
}

export default function CrewCompletionModal({
  request,
  staffName,
  onClose,
  onSubmitReport,
}: CrewCompletionModalProps) {
  const [workPerformed, setWorkPerformed] = useState(
    request.completionReport?.workPerformed ?? ""
  );
  const [completionDescription, setCompletionDescription] = useState(
    request.completionReport?.completionDescription ?? ""
  );
  const [completionDate, setCompletionDate] = useState(
    request.completionReport?.completionDate ?? CREW_TODAY_ISO
  );
  const [afterPhotos, setAfterPhotos] = useState<CrewCompletionPhoto[]>(
    request.completionReport?.afterPhotos ?? []
  );
  const [additionalRemarks, setAdditionalRemarks] = useState(
    request.completionReport?.additionalRemarks ?? ""
  );
  const [materialsUsed, setMaterialsUsed] = useState(
    request.completionReport?.materialsUsed ?? ""
  );
  const [equipmentUsed, setEquipmentUsed] = useState(
    request.completionReport?.equipmentUsed ?? ""
  );
  const [additionalAttachments, setAdditionalAttachments] = useState<string[]>(
    request.completionReport?.additionalAttachments ?? []
  );
  const [attachmentInput, setAttachmentInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setAfterPhotos((prev) => [
            ...prev,
            { name: file.name, url: reader.result as string },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleAddAttachmentName = () => {
    const trimmed = attachmentInput.trim();
    if (!trimmed) return;
    setAdditionalAttachments((prev) => [...prev, trimmed]);
    setAttachmentInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!workPerformed.trim()) {
      setError("Please enter the Repair Work Performed.");
      return;
    }
    if (!completionDescription.trim()) {
      setError("Please provide a detailed Completion Description.");
      return;
    }
    if (!completionDate.trim()) {
      setError("Please select the Completion Date.");
      return;
    }
    if (afterPhotos.length === 0) {
      setError(
        "Please upload at least one After-Repair Photo before submitting."
      );
      return;
    }
    if (!additionalRemarks.trim()) {
      setError("Please enter Additional Remarks.");
      return;
    }

    const report: CrewCompletionReport = {
      workPerformed: workPerformed.trim(),
      completionDescription: completionDescription.trim(),
      completionDate,
      afterPhotos,
      additionalRemarks: additionalRemarks.trim(),
      materialsUsed: materialsUsed.trim() || undefined,
      equipmentUsed: equipmentUsed.trim() || undefined,
      additionalAttachments:
        additionalAttachments.length > 0 ? additionalAttachments : undefined,
      submittedAt: `${CREW_TODAY_ISO} · Submitted for Review`,
      submittedBy: staffName,
      reviewStatus: "Pending Review",
    };

    onSubmitReport(request.id, report);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-2xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div>
            <span className="font-mono text-xs font-bold text-[#c89d3c]">
              {request.id}
            </span>
            <h3 className="text-lg font-bold text-[#162338] mt-0.5">
              Submit Repair Completion Report
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {request.title} · {request.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {request.completionReport?.reviewStatus === "Rejected" &&
          request.completionReport.rejectionReason && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              <p className="font-bold uppercase tracking-wider text-[10.5px] text-rose-600">
                Previous Completion Report Returned by Admin
              </p>
              <p className="mt-1">{request.completionReport.rejectionReason}</p>
            </div>
          )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#162338] mb-1.5">
                Repair Work Performed *
              </label>
              <input
                type="text"
                required
                value={workPerformed}
                onChange={(e) => setWorkPerformed(e.target.value)}
                placeholder="e.g., Replaced condenser relay & cleaned coils"
                className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#162338] mb-1.5">
                Completion Date *
              </label>
              <input
                type="date"
                required
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-800 focus:border-[#162338] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#162338] mb-1.5">
              Completion Description *
            </label>
            <textarea
              rows={3}
              required
              value={completionDescription}
              onChange={(e) => setCompletionDescription(e.target.value)}
              placeholder="Describe the steps completed, test results, and verification..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
            />
          </div>

          {/* After-Repair Photos (Multiple + Previews + Remove) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[#162338]">
                After-Repair Photos * ({afterPhotos.length} attached)
              </label>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1 text-[11px] font-semibold text-[#162338] cursor-pointer"
              >
                + Upload Photos
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            {afterPhotos.length === 0 ? (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-6 text-center text-xs text-slate-500 hover:border-[#162338] hover:text-[#162338] transition-colors cursor-pointer"
              >
                Click to upload one or more after-repair photos (JPG, PNG)
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {afterPhotos.map((photo, idx) => (
                  <div
                    key={`${photo.name}-${idx}`}
                    className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.url}
                      alt={photo.name}
                      className="h-24 w-full rounded-lg object-cover"
                    />
                    <div className="mt-1 flex items-center justify-between gap-1 px-1">
                      <span className="truncate text-[10.5px] text-slate-600">
                        {photo.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAfterPhotos((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#162338] mb-1.5">
              Additional Remarks *
            </label>
            <textarea
              rows={2}
              required
              value={additionalRemarks}
              onChange={(e) => setAdditionalRemarks(e.target.value)}
              placeholder="Safety checks, follow-up notes, or handoff remarks..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#162338] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-[#162338] mb-1.5">
                Materials Used (Optional)
              </label>
              <input
                type="text"
                value={materialsUsed}
                onChange={(e) => setMaterialsUsed(e.target.value)}
                placeholder="e.g., 3/8 in ceramic cartridge, PTFE tape"
                className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#162338] mb-1.5">
                Equipment Used (Optional)
              </label>
              <input
                type="text"
                value={equipmentUsed}
                onChange={(e) => setEquipmentUsed(e.target.value)}
                placeholder="e.g., Digital multimeter, Insulated ladder"
                className="w-full h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#162338] mb-1.5">
              Additional Attachments (Optional)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={attachmentInput}
                onChange={(e) => setAttachmentInput(e.target.value)}
                placeholder="e.g., inspection-checklist.pdf"
                className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddAttachmentName}
                className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 text-xs font-semibold text-[#162338] cursor-pointer"
              >
                Add
              </button>
            </div>
            {additionalAttachments.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {additionalAttachments.map((att, idx) => (
                  <span
                    key={`${att}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] text-slate-700"
                  >
                    {att}
                    <button
                      type="button"
                      onClick={() =>
                        setAdditionalAttachments((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-rose-600 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              Admin verification is required before status becomes officially
              Completed.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#162338] hover:bg-[#1f314d] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Submit Completion Report
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
