
import { Router } from "express";
import { pool } from "../config/db.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/HttpError.js";
import { notifyUser } from "../utils/notify.js";

const router = Router();

function getHallId(req) {
  const hallId = req.user?.hall_id;

  if (!hallId) {
    throw new HttpError(
      403,
      "Your account is not assigned to a hall."
    );
  }

  return hallId;
}

/**
 * GET /authority/dashboard
 */
router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT status, COUNT(*) AS count
       FROM complaints
       WHERE hall_id = ?
       GROUP BY status`,
      [hallId]
    );

    const counts = {
      total: 0,
      pending: 0,
      assigned: 0,
      inProgress: 0,
      resolved: 0,
      closed: 0,
      rejected: 0,
    };

    for (const row of rows) {
      const count = Number(row.count);
      counts.total += count;

      if (row.status === "Pending") counts.pending += count;

      if (
        row.status === "Assigned" ||
        row.status === "Reopened"
      ) {
        counts.assigned += count;
      }

      if (row.status === "In Progress") counts.inProgress += count;
      if (row.status === "Resolved") counts.resolved += count;
      if (row.status === "Closed") counts.closed += count;
      if (row.status === "Rejected") counts.rejected += count;
    }

    res.json({ counts });
  })
);

/**
 * GET /authority/complaints
 */
router.get(
  "/complaints",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT
         c.*,
         u.full_name AS student_name
       FROM complaints c
       LEFT JOIN users u ON c.student_id = u.id
       WHERE c.hall_id = ?
       ORDER BY c.created_at DESC`,
      [hallId]
    );

    res.json(rows);
  })
);

/**
 * GET /authority/staff
 */
router.get(
  "/staff",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT id, full_name, phone, designation
       FROM users
       WHERE role = 'Maintenance Staff'
         AND status = 'Active'
         AND hall_id = ?
       ORDER BY full_name ASC`,
      [hallId]
    );

    res.json(rows);
  })
);

/**
 * GET /authority/complaints/:id
 * Returns complaint details and student-uploaded attachments.
 */
router.get(
  "/complaints/:id",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT
         c.*,
         u.full_name AS student_name,
         u.phone AS student_phone
       FROM complaints c
       LEFT JOIN users u ON c.student_id = u.id
       WHERE c.id = ?
         AND c.hall_id = ?`,
      [req.params.id, hallId]
    );

    if (!rows.length) {
      throw new HttpError(404, "Complaint not found.");
    }

    const [files] = await pool.query(
      `SELECT file_url
       FROM complaint_attachments
       WHERE complaint_id = ?
       ORDER BY id`,
      [req.params.id]
    );

    res.json({
      ...rows[0],
      attachments: files.map((file) => file.file_url),
    });
  })
);

/**
 * GET /authority/work-orders
 * All assigned work orders belonging to this hall.
 */
router.get(
  "/work-orders",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT
         c.id,
         c.complaint_code,
         c.title,
         c.category,
         c.priority,
         c.status,
         c.hall_id,
         c.student_id,
         c.assigned_staff_id,
         c.due_date,
         c.created_at,
         c.assignment_instructions,
         c.completion_notes,
         s.full_name AS assigned_staff_name,
         u.full_name AS student_name
       FROM complaints c
       LEFT JOIN users s
         ON c.assigned_staff_id = s.id
       LEFT JOIN users u
         ON c.student_id = u.id
       WHERE c.hall_id = ?
         AND c.assigned_staff_id IS NOT NULL
         AND c.status IN (
           'Assigned',
           'In Progress',
           'Resolved',
           'Closed',
           'Reopened'
         )
       ORDER BY c.created_at DESC`,
      [hallId]
    );

    res.json(rows);
  })
);

/**
 * GET /authority/completed
 */
router.get(
  "/completed",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const [rows] = await pool.query(
      `SELECT
         c.*,
         u.full_name AS student_name,
         s.full_name AS staff_name
       FROM complaints c
       LEFT JOIN users u ON c.student_id = u.id
       LEFT JOIN users s ON c.assigned_staff_id = s.id
       WHERE c.hall_id = ?
         AND c.status IN ('Resolved', 'Closed')
       ORDER BY c.resolved_at DESC`,
      [hallId]
    );

    res.json(rows);
  })
);

/**
 * PATCH /authority/complaints/:id/assign
 */
router.patch(
  "/complaints/:id/assign",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const {
      staffId,
      instructions,
      expectedCompletion,
    } = req.body;

    if (!staffId) {
      throw new HttpError(400, "Please select a staff member.");
    }

    const [complaints] = await pool.query(
      `SELECT *
       FROM complaints
       WHERE id = ?
         AND hall_id = ?`,
      [req.params.id, hallId]
    );

    const complaint = complaints[0];

    if (!complaint) {
      throw new HttpError(404, "Complaint not found.");
    }

    if (!["Pending", "Assigned", "Reopened"].includes(complaint.status)) {
      throw new HttpError(
        400,
        `A ${complaint.status} complaint cannot be assigned.`
      );
    }

    const [staffRows] = await pool.query(
      `SELECT id, full_name
       FROM users
       WHERE id = ?
         AND role = 'Maintenance Staff'
         AND status = 'Active'
         AND hall_id = ?`,
      [staffId, hallId]
    );

    const staff = staffRows[0];

    if (!staff) {
      throw new HttpError(
        400,
        "Selected maintenance staff is not available in your hall."
      );
    }

    const oldStaffId = complaint.assigned_staff_id;

    await pool.query(
      `UPDATE complaints
       SET assigned_staff_id = ?,
           assignment_instructions = ?,
           due_date = ?,
           status = 'Assigned',
           resolved_at = NULL
       WHERE id = ?
         AND hall_id = ?`,
      [
        staff.id,
        typeof instructions === "string"
          ? instructions.trim() || null
          : null,
        expectedCompletion || null,
        complaint.id,
        hallId,
      ]
    );

    const due = expectedCompletion
      ? ` Expected completion: ${String(expectedCompletion).split("T")[0]}.`
      : "";

    await notifyUser(complaint.student_id, {
      type: "assigned",
      title: "Staff assigned to your complaint",
      message: `${staff.full_name} has been assigned to "${complaint.title}" (${complaint.complaint_code}).`,
      complaintId: complaint.id,
    });

    await notifyUser(staff.id, {
      type: "newTask",
      title: "New work order assigned",
      message:
        `You have been assigned "${complaint.title}" (${complaint.complaint_code}, ${complaint.priority} priority).` +
        due +
        (instructions ? ` Instructions: ${instructions}` : ""),
      complaintId: complaint.id,
    });

    if (
      oldStaffId &&
      String(oldStaffId) !== String(staff.id)
    ) {
      await notifyUser(oldStaffId, {
        type: "taskRemoved",
        title: "Work order reassigned",
        message: `"${complaint.title}" (${complaint.complaint_code}) was reassigned to another staff member.`,
        complaintId: complaint.id,
      });
    }

    res.json({
      message: "Work assigned successfully.",
      assignedStaff: staff,
    });
  })
);

/**
 * PATCH /authority/complaints/:id/reject
 */
router.patch(
  "/complaints/:id/reject",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);

    const reason = String(req.body.reason || "").trim();

    if (!reason) {
      throw new HttpError(400, "Please provide a rejection reason.");
    }

    const [rows] = await pool.query(
      `SELECT *
       FROM complaints
       WHERE id = ?
         AND hall_id = ?`,
      [req.params.id, hallId]
    );

    const complaint = rows[0];

    if (!complaint) {
      throw new HttpError(404, "Complaint not found.");
    }

    if (complaint.status !== "Pending") {
      throw new HttpError(
        400,
        "Only pending complaints can be rejected."
      );
    }

    await pool.query(
      `UPDATE complaints
       SET status = 'Rejected',
           rejection_reason = ?
       WHERE id = ?
         AND hall_id = ?`,
      [reason.slice(0, 500), complaint.id, hallId]
    );

    await notifyUser(complaint.student_id, {
      type: "rejected",
      title: "Your complaint was rejected",
      message: `"${complaint.title}" (${complaint.complaint_code}) was rejected. Reason: ${reason.slice(0, 500)}`,
      complaintId: complaint.id,
    });

    res.json({ message: "Complaint rejected successfully." });
  })
);

/**
 * PATCH /authority/complaints/:id/verify
 *
 * action = "close"  -> Resolved to Closed
 * action = "reopen" -> Resolved to Reopened
 */
router.patch(
  "/complaints/:id/verify",
  asyncHandler(async (req, res) => {
    const hallId = getHallId(req);
    const action = req.body.action;

    if (!["close", "reopen"].includes(action)) {
      throw new HttpError(
        400,
        "Action must be either close or reopen."
      );
    }

    const [rows] = await pool.query(
      `SELECT *
       FROM complaints
       WHERE id = ?
         AND hall_id = ?`,
      [req.params.id, hallId]
    );

    const complaint = rows[0];

    if (!complaint) {
      throw new HttpError(404, "Complaint not found.");
    }

    if (complaint.status !== "Resolved") {
      throw new HttpError(
        400,
        "Only resolved work orders can be verified."
      );
    }

    if (action === "close") {
      await pool.query(
        `UPDATE complaints
         SET status = 'Closed'
         WHERE id = ?
           AND hall_id = ?`,
        [complaint.id, hallId]
      );

      await notifyUser(complaint.student_id, {
        type: "closed",
        title: "Complaint officially closed",
        message: `Your complaint "${complaint.title}" (${complaint.complaint_code}) has been verified and closed by the Hall Authority.`,
        complaintId: complaint.id,
      });

      res.json({
        message: "Work verified and complaint closed successfully.",
        status: "Closed",
      });

      return;
    }

    await pool.query(
      `UPDATE complaints
       SET status = 'Reopened',
           resolved_at = NULL
       WHERE id = ?
         AND hall_id = ?`,
      [complaint.id, hallId]
    );

    if (complaint.assigned_staff_id) {
      await notifyUser(complaint.assigned_staff_id, {
        type: "taskReopened",
        title: "Work order reopened",
        message: `The Hall Authority reopened "${complaint.title}" (${complaint.complaint_code}). Please review the work again.`,
        complaintId: complaint.id,
      });
    }

    await notifyUser(complaint.student_id, {
      type: "reopened",
      title: "Your complaint has been reopened",
      message: `The Hall Authority requested further work on "${complaint.title}" (${complaint.complaint_code}).`,
      complaintId: complaint.id,
    });

    res.json({
      message: "Work order reopened successfully.",
      status: "Reopened",
    });
  })
);

export default router;
