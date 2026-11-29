"use client";

import React, { useState, useEffect } from "react";
import { Appointment, FamilyMember, Hospital } from "@/types";
import { hospitalsApi } from "@/lib/api";
import {
  X,
  Calendar,
  Bell,
  CheckCircle2,
  HeartHandshake,
  AlertCircle,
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

  useEffect(() => {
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

  const currentMember = familyMembers.find((m) => String(m.id) === String(selectedMemberId));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRescheduling && (!selectedMemberId || !selectedHospitalId)) {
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
      caregiverAssisted: Boolean(currentMember?.isElderly),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-6 bg-slate-900 text-white flex items-start justify-between">
          <div>
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Calendar className="w-4 h-4" />
              <span>
                {isRescheduling ? "Reschedule Appointment" : "Schedule Healthcare Appointment"}
              </span>
            </div>
            <h2 className="text-xl font-bold">
              {isRescheduling ? "Update Appointment Details" : "Book Doctor Visit"}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Appointment schedule and in-app reminder preferences stored securely in MySQL.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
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
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Hospital (Database Directory)
                </label>
                {initialHospital ? (
                  <input
                    type="text"
                    value={initialHospital.name}
                    readOnly
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-100 text-slate-800 text-sm font-semibold"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
                  >
                    {hospitalOptions.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.city})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Doctor Name
                </label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Ramesh Rao"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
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
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Date
              </label>
              <input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Preferred Time Slot
              </label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-teal-500"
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

          {/* Reminder Preferences */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <Bell className="w-4 h-4 text-teal-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-800">In-App Reminder Schedule</p>
                <p className="text-[11px] text-slate-500">
                  Saved in MySQL notifications table (external SMS not configured)
                </p>
              </div>
            </div>
            <select
              value={reminderFrequency}
              onChange={(e) => setReminderFrequency(e.target.value as any)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
            >
              <option value="Both">Both 24h &amp; 2h Before</option>
              <option value="24 Hours Before">24 Hours Before Only</option>
              <option value="2 Hours Before">2 Hours Before Only</option>
            </select>
          </div>

          {/* Submit Actions */}
          <div className="pt-2 flex items-center justify-end space-x-3">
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
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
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
