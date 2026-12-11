
import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  UserCog,
  Ban,
  Clock,
  X,
  Phone,
  Wrench,
  CheckCircle2,
  User,
  FileText,
  RotateCcw,
  ShieldCheck,
  MapPin,
} from "lucide-react";

import {
  getComplaintDetails,
  getMaintenanceStaff,
  assignWork,
  rejectComplaint,
  verifyComplaint,
} from "../../api/hallAuthorityApi";

import RejectComplaintModal from "../../components/hall-authority/RejectComplaintModal";
import useFetch from "../../hooks/useFetch";
import StatusBadge from "../../components/common/Badge/StatusBadge";
import PriorityBadge from "../../components/common/Badge/PriorityBadge";
import CategoryIcon from "../../components/common/CategoryIcon";
import Loader from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import { useToast } from "../../components/common/Toast";

function formatDate(value, includeTime = false) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime
      ? { hour: "2-digit", minute: "2-digit" }
      : {}),
  });
}

function InfoItem({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-800">
        {value || "N/A"}
      </p>
    </div>
  );
}

function DetailSection({ title, icon: Icon, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Icon className="h-4 w-4 text-slate-500" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function LocalAssignModal({
  complaint,
  staffList,
  onAssign,
  onClose,
  submitting,
}) {
  const [selectedStaffId, setSelectedStaffId] = useState(
    complaint.assigned_staff_id || ""
  );

  const [instructions, setInstructions] = useState(
    complaint.assignment_instructions || ""
  );

  const [expectedCompletion, setExpectedCompletion] = useState(
    complaint.due_date
      ? String(complaint.due_date).split("T")[0].split(" ")[0]
      : ""
  );

  const isReassign = !!complaint.assigned_staff_id;
  const canConfirm = selectedStaffId && expectedCompletion;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isReassign
                ? "Reassign Maintenance Work"
                : "Assign Maintenance Work"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {complaint.complaint_code || `Complaint#${complaint.id}`}
            </p>
          </div>

          <button
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-100 px-6 py-4">
          <p className="text-sm font-semibold text-slate-800">
            {complaint.title}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {complaint.student_name} · {complaint.category}
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div>
            <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Select Maintenance Staff
            </label>

            {staffList.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
                No active maintenance staff are available for your hall.
              </p>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {staffList.map((staff) => {
                  const selected =
                    String(selectedStaffId) === String(staff.id);

                  return (
                    <button
                      key={staff.id}
                      type="button"
                      onClick={() => setSelectedStaffId(staff.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-indigo-500 bg-indigo-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                        <User className="h-5 w-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">
                          {staff.full_name || "Staff Member"}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <Wrench className="h-3 w-3" />
                          {staff.designation || "Maintenance"}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                          <Phone className="h-3 w-3" />
                          {staff.phone || "No phone"}
                        </p>
                      </div>

                      {selected && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-indigo-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Instructions for Staff
            </label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={3}
              placeholder="Describe the work that needs to be done..."
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Expected Completion Date
            </label>
            <input
              type="date"
              value={expectedCompletion}
              onChange={(e) => setExpectedCompletion(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            disabled={!canConfirm || submitting || staffList.length === 0}
            onClick={() =>
              onAssign(complaint.id, {
                staffId: selectedStaffId,
                instructions,
                expectedCompletion,
              })
            }
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting
              ? "Saving..."
              : isReassign
                ? "Confirm Reassignment"
                : "Confirm Assignment"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ComplaintDetailsPage() {
  const { id } = useParams();
  const toast = useToast();

  const {
    data: complaint,
    loading,
    error,
    reload,
  } = useFetch(() => getComplaintDetails(id), [id]);

  const {
    data: staffData,
    loading: staffLoading,
  } = useFetch(() => getMaintenanceStaff(), []);

  const staffList = Array.isArray(staffData) ? staffData : [];

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (error) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  if (loading || !complaint) {
    return <Loader label="Loading complaint details..." />;
  }

  const currentStaff = staffList.find(
    (staff) => String(staff.id) === String(complaint.assigned_staff_id)
  );

  const canAssign = ["Pending", "Assigned", "Reopened"].includes(
    complaint.status
  );

  const canReject = complaint.status === "Pending";
  const canVerify = complaint.status === "Resolved";

  const handleAssign = async (complaintId, data) => {
    setSubmitting(true);

    try {
      await assignWork(complaintId, data);
      toast?.showToast(
        "Maintenance work assigned successfully.",
        "success"
      );
      setShowAssignModal(false);
      await reload();
    } catch (err) {
      toast?.showToast(
        err.message || "Failed to assign maintenance work.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (_id, reason) => {
    setSubmitting(true);

    try {
      await rejectComplaint(complaint.id, reason);
      toast?.showToast(
        "Complaint rejected. The student has been notified.",
        "success"
      );
      setShowRejectModal(false);
      await reload();
    } catch (err) {
      toast?.showToast(
        err.message || "Failed to reject complaint.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerification = async (action) => {
    const isClose = action === "close";

    const confirmed = window.confirm(
      isClose
        ? "Are you sure you want to verify the completed work and close this complaint?"
        : "Are you sure you want to reopen this complaint and request further work?"
    );

    if (!confirmed) return;

    setSubmitting(true);

    try {
      await verifyComplaint(complaint.id, action);

      toast?.showToast(
        isClose
          ? "Work verified. Complaint closed successfully."
          : "Complaint reopened. Further work requested.",
        "success"
      );

      await reload();
    } catch (err) {
      toast?.showToast(
        err.message || "Failed to update complaint.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isRoomComplaint = complaint.location_type === "Room";

  const hasLocation =
    complaint.location_type ||
    complaint.location_area ||
    complaint.location_details ||
    complaint.location_block ||
    complaint.location_room_number;

  const apiOrigin = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
  ).replace(/\/api\/?$/, "");

  const attachments = Array.isArray(complaint.attachments)
    ? complaint.attachments
    : [];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link
        to="/hall-authority/complaints"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Complaints
      </Link>

      {/* Complaint overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <CategoryIcon category={complaint.category} size="md" />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-400">
              {complaint.complaint_code || `Complaint#${complaint.id}`}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              {complaint.title || "Untitled complaint"}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {complaint.category || "Uncategorized"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-5">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Complaint Description
          </h2>
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
            {complaint.description || "No description provided."}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-5 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <InfoItem
            label="Complaint ID"
            value={complaint.complaint_code || complaint.id}
          />
          <InfoItem
            label="Submitted"
            value={formatDate(complaint.created_at)}
          />
          <InfoItem
            label="Last Updated"
            value={formatDate(complaint.updated_at)}
          />
        </div>
      </div>

      {/* Complaint Photos */}
      {attachments.length > 0 && (
        <DetailSection title="Complaint Photos" icon={FileText}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {attachments.map((photo, index) => {
              const imageUrl = photo.startsWith("http")
                ? photo
                : `${apiOrigin}${photo.startsWith("/") ? "" : "/"}${photo}`;

              return (
                <a
                  key={`${photo}-${index}`}
                  href={imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group overflow-hidden rounded-xl border border-slate-200"
                >
                  <img
                    src={imageUrl}
                    alt={`Complaint attachment ${index + 1}`}
                    loading="lazy"
                    className="h-40 w-full object-cover transition duration-200 group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  <p className="bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
                    View Photo {index + 1}
                  </p>
                </a>
              );
            })}
          </div>
        </DetailSection>
      )}

      {/* Student information */}
      <DetailSection title="Student Information" icon={User}>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
          <InfoItem
            label="Student Name"
            value={complaint.student_name}
          />
          <InfoItem
            label="Phone Number"
            value={complaint.student_phone}
          />
          <InfoItem
            label="Block"
            value={complaint.location_block}
          />
          <InfoItem
            label="Room Number"
            value={complaint.location_room_number}
          />
        </div>
      </DetailSection>

      {/* Complaint location */}
      <DetailSection title="Complaint Location" icon={MapPin}>
        {!hasLocation ? (
          <p className="text-sm text-slate-500">
            Location information is not available for this complaint.
          </p>
        ) : isRoomComplaint ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            <InfoItem label="Location Type" value="Room" />
            <InfoItem
              label="Block"
              value={complaint.location_block}
            />
            <InfoItem
              label="Room Number"
              value={complaint.location_room_number}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <InfoItem
              label="Location Type"
              value={complaint.location_type || "Common Area"}
            />
            <InfoItem
              label="Area"
              value={complaint.location_area}
            />
            <div className="sm:col-span-2">
              <InfoItem
                label="Specific Location Details"
                value={complaint.location_details}
              />
            </div>
          </div>
        )}
      </DetailSection>

      {/* Assignment information */}
      {complaint.assigned_staff_id && (
        <DetailSection title="Maintenance Assignment" icon={Wrench}>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            <InfoItem
              label="Assigned Staff"
              value={
                currentStaff?.full_name ||
                `Staff #${complaint.assigned_staff_id}`
              }
            />
            <InfoItem
              label="Designation"
              value={currentStaff?.designation}
            />
            <InfoItem
              label="Expected Completion"
              value={formatDate(complaint.due_date)}
            />
          </div>

          {complaint.assignment_instructions && (
            <div className="mt-5 rounded-lg bg-slate-50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Instructions
              </p>
              <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {complaint.assignment_instructions}
              </p>
            </div>
          )}
        </DetailSection>
      )}

      {/* Completion information */}
      {complaint.completion_notes && (
        <DetailSection title="Maintenance Completion Report" icon={FileText}>
          <div className="rounded-lg bg-emerald-50 p-4">
            <p className="whitespace-pre-wrap text-sm leading-6 text-emerald-900">
              {complaint.completion_notes}
            </p>
          </div>

          {complaint.resolved_at && (
            <p className="mt-3 text-xs text-slate-500">
              Submitted for verification:{" "}
              {formatDate(complaint.resolved_at, true)}
            </p>
          )}
        </DetailSection>
      )}

      {/* Rejection information */}
      {complaint.rejection_reason && (
        <DetailSection title="Rejection Information" icon={Ban}>
          <p className="whitespace-pre-wrap text-sm leading-6 text-rose-700">
            {complaint.rejection_reason}
          </p>
        </DetailSection>
      )}

      {/* Workflow actions */}
      {(canAssign || canReject || canVerify) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">
            Complaint Actions
          </h2>

          <div className="flex flex-wrap gap-3">
            {canReject && (
              <button
                onClick={() => setShowRejectModal(true)}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <Ban className="h-4 w-4" />
                Reject Complaint
              </button>
            )}

            {canAssign && (
              <button
                onClick={() => setShowAssignModal(true)}
                disabled={submitting || staffLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <UserCog className="h-4 w-4" />
                {complaint.assigned_staff_id
                  ? "Reassign Staff"
                  : "Assign Staff"}
              </button>
            )}

            {canVerify && (
              <>
                <button
                  onClick={() => handleVerification("close")}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verify & Close
                </button>

                <button
                  onClick={() => handleVerification("reopen")}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Request Further Work
                </button>
              </>
            )}
          </div>

          {canVerify && (
            <p className="mt-3 text-xs leading-5 text-slate-500">
              The maintenance staff has marked this work as completed.
              Review the completion report before closing or reopening it.
            </p>
          )}
        </section>
      )}

      {/* History */}
      <DetailSection title="Complaint History" icon={Clock}>
        <div className="relative ml-2 space-y-5 border-l border-slate-200 pl-6">
          <div className="relative">
            <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-indigo-500 ring-4 ring-white" />
            <p className="text-sm font-medium text-slate-800">
              Complaint Submitted
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatDate(complaint.created_at, true)}
            </p>
          </div>

          {complaint.assigned_staff_id && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-blue-500 ring-4 ring-white" />
              <p className="text-sm font-medium text-slate-800">
                Maintenance Staff Assigned
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {currentStaff?.full_name ||
                  `Staff #${complaint.assigned_staff_id}`}
              </p>
            </div>
          )}

          {complaint.resolved_at && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-emerald-500 ring-4 ring-white" />
              <p className="text-sm font-medium text-slate-800">
                Work Submitted for Verification
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDate(complaint.resolved_at, true)}
              </p>
            </div>
          )}

          {complaint.status === "Closed" && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-emerald-600 ring-4 ring-white" />
              <p className="text-sm font-medium text-emerald-700">
                Complaint Closed
              </p>
            </div>
          )}

          {complaint.status === "Rejected" && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-rose-500 ring-4 ring-white" />
              <p className="text-sm font-medium text-rose-700">
                Complaint Rejected
              </p>
            </div>
          )}
        </div>
      </DetailSection>

      {/* Modals */}
      {showRejectModal && (
        <RejectComplaintModal
          complaint={{
            ...complaint,
            id: complaint.complaint_code || complaint.id,
          }}
          onReject={handleReject}
          onClose={() => setShowRejectModal(false)}
        />
      )}

      {showAssignModal && (
        <LocalAssignModal
          complaint={complaint}
          staffList={staffList}
          onAssign={handleAssign}
          onClose={() => setShowAssignModal(false)}
          submitting={submitting}
        />
      )}
    </div>
  );
}
