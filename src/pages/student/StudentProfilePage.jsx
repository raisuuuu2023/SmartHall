
import React, { useState, useEffect, useRef } from "react";
import {
  Camera,
  ChevronRight,
  KeyRound,
  X,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  LockKeyhole,
  CheckCircle2,
} from "lucide-react";

import { request, BASE_URL } from "../../api/apiClient";

const API_ORIGIN = BASE_URL.replace(/\/api\/?$/, "");

function getImageUrl(url) {
  if (!url) return null;

  // Cloudinary URLs are already complete HTTPS URLs.
  // Older uploaded images may still use local /uploads paths.
  if (url.startsWith("http")) {
    return url;
  }

  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-800">
        {value || "Not set"}
      </span>
    </div>
  );
}

export default function StudentProfilePage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fileRef = useRef(null);

  // Change password states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordStep, setPasswordStep] = useState(1);

  const [sendingOtp, setSendingOtp] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [passwordEmail, setPasswordEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Fetch profile
  useEffect(() => {
    request("/profile")
      .then((data) => {
        setProfile(data);
        setPhone(data.phone || "");
      })
      .catch((err) => setError(err.message));
  }, []);

  // Upload profile picture
  const handlePicture = async (e) => {
    const file = e.target.files[0];

    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("Image must be under 2 MB.");
      e.target.value = "";
      return;
    }

    const form = new FormData();
    form.append("picture", file);

    try {
      const data = await request("/profile/picture", {
        method: "POST",
        body: form,
      });

      setProfile((p) => ({
        ...p,
        profile_picture: data.profilePicture,
      }));
    } catch (err) {
      alert(err.message);
    }

    e.target.value = "";
  };

  // Save phone number
  const handleSavePhone = async () => {
    setSaving(true);
    setFormError("");

    try {
      await request("/profile", {
        method: "PUT",
        body: { phone },
      });

      setProfile((p) => ({ ...p, phone }));
      setEditing(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setPhone(profile.phone || "");
    setFormError("");
    setEditing(false);
  };

  // Reset password modal
  const closePasswordModal = () => {
    if (sendingOtp || changingPassword) return;

    setShowPasswordModal(false);
    setPasswordStep(1);

    setOtp("");
    setNewPassword("");
    setConfirmPassword("");

    setPasswordError("");
    setPasswordSuccess("");

    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  // Send OTP
  const handleSendOtp = async () => {
    setSendingOtp(true);
    setPasswordError("");
    setPasswordSuccess("");

    try {
      const data = await request(
        "/profile/change-password/request-otp",
        { method: "POST" }
      );

      setPasswordEmail(data.email || profile.email);
      setPasswordStep(2);
      setPasswordSuccess(data.message);
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSendingOtp(false);
    }
  };

  // Verify OTP and change password
  const handleChangePassword = async (e) => {
    e.preventDefault();

    setPasswordError("");
    setPasswordSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setPasswordError("Please enter a valid 6-digit OTP.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword.length > 72) {
      setPasswordError("Password cannot exceed 72 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setChangingPassword(true);

    try {
      const data = await request(
        "/profile/change-password/verify",
        {
          method: "POST",
          body: {
            otp,
            newPassword,
          },
        }
      );

      setPasswordSuccess(data.message);
      setPasswordStep(3);

      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setChangingPassword(false);
    }
  };

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }

  if (!profile) {
    return <p className="text-sm text-slate-500">Loading...</p>;
  }

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          My Profile
        </h1>
        <p className="text-sm text-slate-500">
          View and manage your profile information
        </p>
      </div>

      {/* Profile Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Profile Picture */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <div className="relative mx-auto mb-4 h-24 w-24">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-3xl font-semibold text-indigo-600">
              {profile.profile_picture ? (
                <img
                  src={getImageUrl(profile.profile_picture)}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.full_name?.charAt(0) || "U"
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handlePicture}
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="text-base font-semibold text-slate-900">
            {profile.full_name}
          </p>

          <p className="text-sm text-slate-500">
            {profile.role}
          </p>

          <p className="mt-1 text-xs text-slate-400">
            {profile.email}
          </p>
        </div>

        {/* Personal Information */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Personal Information
            </h2>

            {editing ? (
              <div className="flex gap-3">
                <button
                  onClick={handleCancel}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>

                <button
                  onClick={handleSavePhone}
                  disabled={saving}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Edit
              </button>
            )}
          </div>

          <InfoRow label="Full Name" value={profile.full_name} />
          <InfoRow label="Email" value={profile.email} />

          <div className="flex items-center justify-between py-1.5 text-sm">
            <span className="text-slate-500">Phone Number</span>

            {editing ? (
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                maxLength={11}
                className="w-36 rounded-md border border-slate-300 px-2 py-1 text-right text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100"
              />
            ) : (
              <span className="font-medium text-slate-800">
                {profile.phone || "Not set"}
              </span>
            )}
          </div>

          {formError && (
            <p className="mt-2 text-xs text-red-600">
              {formError}
            </p>
          )}
        </div>

        {/* Hall Information */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Hall Information
            </h2>

            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
              Read-only
            </span>
          </div>

          <InfoRow
            label="Assigned Hall"
            value={profile.hall_name || "Not assigned"}
          />

          <InfoRow
            label="Department"
            value={profile.department}
          />

          <InfoRow
            label="Block"
            value={profile.block}
          />

          <InfoRow
            label="Room Number"
            value={profile.room_number}
          />
        </div>
      </div>

      {/* Security Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-3 text-sm font-semibold text-slate-800">
          Security
        </h2>

        <button
          type="button"
          onClick={() => {
            setPasswordEmail(profile.email);
            setPasswordError("");
            setPasswordSuccess("");
            setShowPasswordModal(true);
          }}
          className="flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:bg-slate-50"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
            <KeyRound className="h-4 w-4" />
          </div>

          <div className="flex-1">
            <p className="text-sm font-medium text-slate-800">
              Change Password
            </p>

            <p className="text-xs text-slate-400">
              Update your password regularly to keep your account secure.
            </p>
          </div>

          <ChevronRight className="h-4 w-4 text-slate-300" />
        </button>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closePasswordModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-modal-title"
            className="relative my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >

            {/* Close Button */}
            <button
              type="button"
              onClick={closePasswordModal}
              disabled={sendingOtp || changingPassword}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Step Indicator */}
            <div className="mb-5 flex items-center gap-2">
              {[1, 2, 3].map((step) => (
                <React.Fragment key={step}>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                      passwordStep >= step
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {passwordStep > step ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      step
                    )}
                  </div>

                  {step !== 3 && (
                    <div
                      className={`h-0.5 flex-1 ${
                        passwordStep > step
                          ? "bg-indigo-600"
                          : "bg-slate-200"
                      }`}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* STEP 1: Send OTP */}
            {passwordStep === 1 && (
              <>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                  <Mail className="h-6 w-6" />
                </div>

                <h2
                  id="password-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Verify Your Email
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  We will send a six-digit verification code to your
                  registered email address.
                </p>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-1 text-xs text-slate-400">
                    Registered email
                  </p>

                  <p className="break-all text-sm font-medium text-slate-800">
                    {profile.email}
                  </p>
                </div>

                {passwordError && (
                  <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-600">
                    {passwordError}
                  </p>
                )}

                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={closePasswordModal}
                    disabled={sendingOtp}
                    className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={sendingOtp}
                    className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sendingOtp ? "Sending..." : "Send OTP"}
                  </button>
                </div>
              </>
            )}

            {/* STEP 2: OTP and New Password */}
            {passwordStep === 2 && (
              <>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                  <ShieldCheck className="h-6 w-6" />
                </div>

                <h2
                  id="password-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Create New Password
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Enter the verification code sent to{" "}
                  <span className="font-medium text-slate-700">
                    {passwordEmail}
                  </span>
                  . Then choose your new password.
                </p>

                <form
                  onSubmit={handleChangePassword}
                  className="mt-5 space-y-4"
                >
                  {/* OTP */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Verification Code
                    </label>

                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) =>
                        setOtp(
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="Enter 6-digit OTP"
                      maxLength={6}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center text-lg tracking-[0.4em] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      New Password
                    </label>

                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        minLength={8}
                        maxLength={72}
                        required
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowNewPassword(!showNewPassword)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <p className="mt-1 text-xs text-slate-400">
                      Use at least 8 characters.
                    </p>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Confirm New Password
                    </label>

                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) =>
                          setConfirmPassword(e.target.value)
                        }
                        placeholder="Confirm new password"
                        minLength={8}
                        maxLength={72}
                        required
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Error */}
                  {passwordError && (
                    <p className="rounded-lg bg-red-50 p-3 text-xs text-red-600">
                      {passwordError}
                    </p>
                  )}

                  {/* Actions */}
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <LockKeyhole className="h-4 w-4" />

                    {changingPassword
                      ? "Updating Password..."
                      : "Verify & Change Password"}
                  </button>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={sendingOtp || changingPassword}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                    >
                      {sendingOtp ? "Sending..." : "Resend OTP"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPasswordStep(1);
                        setOtp("");
                        setPasswordError("");
                        setPasswordSuccess("");
                      }}
                      disabled={sendingOtp || changingPassword}
                      className="text-xs font-medium text-slate-500 hover:text-slate-700"
                    >
                      Back
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* STEP 3: Success */}
            {passwordStep === 3 && (
              <div className="py-5 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <CheckCircle2 className="h-9 w-9" />
                </div>

                <h2
                  id="password-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Password Changed!
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Your password has been updated successfully.
                  You can now use your new password the next time you log in.
                </p>

                <button
                  type="button"
                  onClick={closePasswordModal}
                  className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
