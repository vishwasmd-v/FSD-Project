"use client";

import React, { useState, useEffect } from "react";
import { Appointment, FamilyMember, Hospital } from "@/types";
import { authApi, hospitalsApi } from "@/lib/api";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  X,
  Calendar,
  Bell,
  CheckCircle2,
  HeartHandshake,
  AlertCircle,
  MessageSquare,
} from "lucide-react";

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyMembers: FamilyMember[];
  initialHospital?: Hospital | null;
  appointmentToReschedule?: Appointment | null;
  onSaveAppointment: (appointmentData: any) => void;
}

export const TIME_SLOTS = [
  "09:30 AM",
  "10:15 AM",
  "11:00 AM",
  "11:45 AM",
  "02:30 PM",
  "03:15 PM",
  "04:00 PM",
  "05:30 PM",
];

export default function AppointmentModal({
  isOpen,
  onClose,
  familyMembers,
  initialHospital,
  appointmentToReschedule,
  onSaveAppointment,
}: AppointmentModalProps) {
  if (!isOpen) return null;

  const isRescheduling = Boolean(appointmentToReschedule);

  const [hospitalOptions, setHospitalOptions] = useState<Array<{ id: string; name: string; city: string; address?: string }>>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    appointmentToReschedule?.memberId || (familyMembers[0]?.id ? String(familyMembers[0].id) : "")
  );
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(
    initialHospital?.id ? String(initialHospital.id) : ""
  );
  const [hospitalName, setHospitalName] = useState<string>(
    appointmentToReschedule?.hospitalName || initialHospital?.name || ""
  );
  const [doctorName, setDoctorName] = useState<string>(
    appointmentToReschedule?.doctorName || ""
  );
  const [specialty, setSpecialty] = useState<string>(
    appointmentToReschedule?.specialty || initialHospital?.specialties?.[0] || "General Medicine"
  );
  const [appointmentDate, setAppointmentDate] = useState<string>(
    appointmentToReschedule?.appointmentDate ||
      new Date(Date.now() + 86400000 * 2).toISOString().split("T")[0]
  );
  const [timeSlot, setTimeSlot] = useState<string>(
    appointmentToReschedule?.timeSlot || "10:15 AM"
  );
  const [reason, setReason] = useState<string>(
    appointmentToReschedule?.reasonForVisit || ""
  );
  const [reminderFrequency, setReminderFrequency] = useState<
    "24 Hours Before" | "2 Hours Before" | "Both"
  >("Both");
  const [smsConsent, setSmsConsent] = useState<boolean>(
    Boolean(appointmentToReschedule?.smsConsent ?? false)
  );
  const [verifiedPhone, setVerifiedPhone] = useState<string>("");
  const [isPhoneVerified, setIsPhoneVerified] = useState<boolean>(false);
  const [mobileInput, setMobileInput] = useState<string>("");
  const [verifyingMobile, setVerifyingMobile] = useState<boolean>(false);
  const [mobileError, setMobileError] = useState<string | null>(null);

  useEffect(() => {
    authApi
      .getMe()
      .then((res) => {
        if (res?.success && res?.user) {
          const phone = res.user.phone || "";
          setVerifiedPhone(phone);
          setMobileInput(phone);
          setIsPhoneVerified(Boolean(res.user.phone_verified));
          if (!appointmentToReschedule && res.user.phone_verified && res.user.sms_consent) {
            setSmsConsent(true);
          }
        }
      })
      .catch(() => {});

    if (!initialHospital && !isRescheduling) {
      hospitalsApi
        .getHospitals()
        .then((res) => {
          if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
            const opts = res.data.map((h: any) => ({
              id: String(h.id),
              name: h.name,
              city: h.city,
              address: h.address || `${h.locality}, ${h.city}`,
            }));
            setHospitalOptions(opts);
            setSelectedHospitalId((prev) => prev || opts[0].id);
            setHospitalName((prev) => prev || opts[0].name);
          }
        })
        .catch(() => {});
    }
  }, [initialHospital, isRescheduling]);

  useBodyScrollLock(true);

  const currentMember = familyMembers.find((m) => String(m.id) === String(selectedMemberId));

  const handleVerifyMobile = async () => {
    setMobileError(null);
    setVerifyingMobile(true);
    try {
      const res = await authApi.verifyMobile(mobileInput, true);
      if (res?.success && res?.user) {
        setVerifiedPhone(res.user.phone || mobileInput);
        setIsPhoneVerified(Boolean(res.user.phone_verified));
        setSmsConsent(true);
      }
    } catch (err: any) {
      setMobileError(err?.message || "Invalid 10-digit Indian mobile number.");
    } finally {
      setVerifyingMobile(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRescheduling && (!selectedMemberId || !selectedHospitalId)) {
      return;
    }
    if (smsConsent && !isPhoneVerified) {
      setMobileError("Please verify your 10-digit mobile number to enable SMS reminders.");
      return;
    }
    const chosenHospital = hospitalOptions.find((h) => h.id === selectedHospitalId);
    onSaveAppointment({
      action: isRescheduling ? "update_status" : "create",
      appointmentId: appointmentToReschedule?.id,
      newStatus: isRescheduling ? "Rescheduled" : "Upcoming",
      memberId: selectedMemberId,
      memberName: currentMember?.name || "Family Member",
      relationship: currentMember
        ? `${currentMember.relationship}${currentMember.isElderly ? " (Senior)" : ""}`
        : "Self",
      hospitalId: selectedHospitalId || initialHospital?.id,
      hospitalName: chosenHospital?.name || hospitalName,
      hospitalAddress: chosenHospital?.address || initialHospital?.address || "",
      doctorName: doctorName.trim(),
      specialty: specialty.trim(),
      appointmentDate,
      timeSlot,
      reasonForVisit: reason.trim(),
      reminderFrequency,
      smsConsent,
      patientMobile: verifiedPhone || undefined,
      caregiverAssisted: Boolean(currentMember?.isElderly),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 !mt-0 z-[100] overflow-hidden overscroll-none bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] supports-[height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                {isRescheduling ? "Reschedule Appointment" : "Schedule Healthcare Appointment"}
              </span>
            </div>
            <h2 className="text-xl font-bold">
              {isRescheduling ? "Update Appointment Details" : "Book Doctor Visit"}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Appointment schedule and in-app reminder preferences stored securely in the database.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
          {!isRescheduling && familyMembers.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start space-x-2.5">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <span className="font-bold block">No Family Member Profiles Found</span>
                <span>
                  Please add at least one family member (or Self profile) in the Medical Profiles tab before booking an appointment.
                </span>
              </div>
            </div>
          ) : (
            !isRescheduling && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Select Patient / Family Member
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {familyMembers.map((member) => (
                    <button
                      type="button"
                      key={member.id}
                      onClick={() => setSelectedMemberId(String(member.id))}
                      className={`p-3 rounded-xl border text-left flex flex-col transition-all ${
                        String(selectedMemberId) === String(member.id)
                          ? "border-teal-600 bg-teal-50/80 shadow-xs ring-2 ring-teal-500/20"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-900 truncate">{member.name}</span>
                      <div className="flex items-center space-x-1 mt-1">
                        <span className="text-[11px] text-slate-500">{member.relationship}</span>
                        {member.isElderly && (
                          <span className="px-1.5 py-0.2 text-[9px] font-bold rounded-sm bg-amber-100 text-amber-800">
                            Senior
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          {currentMember?.isElderly && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-start space-x-2.5">
              <HeartHandshake className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-900">
                <span className="font-bold">Senior Care Priority: </span>
                Marked for caregiver-assisted scheduling and browser voice-readout reminders.
              </div>
            </div>
          )}

          {/* Hospital & Doctor */}
          {!isRescheduling && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Hospital (Database Directory)
                </label>
                {initialHospital ? (
                  <input
                    type="text"
                    value={initialHospital.name}
                    readOnly
                    className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-slate-800 text-sm font-semibold"
                  />
                ) : (
                  <select
                    value={selectedHospitalId}
                    onChange={(e) => {
                      setSelectedHospitalId(e.target.value);
                      const found = hospitalOptions.find((h) => h.id === e.target.value);
                      if (found) setHospitalName(found.name);
                    }}
                    required
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
                  >
                    {hospitalOptions.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.city})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Doctor Name
                </label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Ramesh Rao"
                  required
                  className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          )}

          {!isRescheduling && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Medical Specialty
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Cardiology, General Medicine, Orthopedics"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}

          {/* Date & Time Slot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Date
              </label>
              <input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                required
                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Preferred Time Slot
              </label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full min-w-0 max-w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reason for Visit */}
          {!isRescheduling && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Reason for Visit / Chief Complaint
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Regular BP checkup, Blood report review..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}

          {/* Reminder Preferences & DLT SMS Consent */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <Bell className="w-4 h-4 text-teal-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">24-Hour Reminder Schedule</p>
                  <p className="text-[11px] text-slate-500">
                    Tracked in database &amp; dispatched automatically 24h before your visit.
                  </p>
                </div>
              </div>
              <select
                value={reminderFrequency}
                onChange={(e) => setReminderFrequency(e.target.value as any)}
                className="w-full sm:w-auto max-w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
              >
                <option value="24 Hours Before">24 Hours Before (SMS)</option>
                <option value="Both">Both 24h &amp; 2h Before</option>
                <option value="2 Hours Before">2 Hours Before Only</option>
              </select>
            </div>

            <div className="pt-2.5 border-t border-slate-200 space-y-2">
              <div className="flex items-start space-x-2">
                <input
                  id="apt-sms-consent"
                  type="checkbox"
                  checked={smsConsent}
                  onChange={(e) => {
                    setSmsConsent(e.target.checked);
                    setMobileError(null);
                  }}
                  className="mt-0.5 w-4 h-4 rounded-sm border-slate-300 text-teal-600 accent-teal-600 shrink-0"
                />
                <label htmlFor="apt-sms-consent" className="text-xs text-slate-700 leading-snug cursor-pointer">
                  <span className="font-bold text-slate-900 inline-flex items-center space-x-1">
                    <MessageSquare className="w-3.5 h-3.5 text-teal-600 mr-1" />
                    <span>Enable Automatic 24-Hour SMS Reminder:</span>
                  </span>{" "}
                  I consent to receive DLT-compliant appointment reminder SMS on my verified mobile number.
                </label>
              </div>

              {smsConsent && (
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  {isPhoneVerified && verifiedPhone ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-700 font-bold flex items-center space-x-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified Mobile: {verifiedPhone}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsPhoneVerified(false)}
                        className="text-teal-700 font-semibold hover:underline"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Verify 10-Digit Indian Mobile Number for SMS Alerts
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="tel"
                          value={mobileInput}
                          onChange={(e) => setMobileInput(e.target.value)}
                          placeholder="e.g. 9876543210"
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyMobile}
                          disabled={verifyingMobile || !mobileInput.trim()}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs disabled:opacity-50 shrink-0"
                        >
                          {verifyingMobile ? "Verifying..." : "Verify Mobile"}
                        </button>
                      </div>
                    </div>
                  )}

                  {mobileError && (
                    <p className="text-[11px] font-bold text-rose-700">{mobileError}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Submit Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isRescheduling && familyMembers.length === 0}
              className="flex items-center justify-center space-x-2 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isRescheduling ? "Save Rescheduled Time" : "Confirm Appointment"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
