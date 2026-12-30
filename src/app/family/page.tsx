"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { FamilyMember, Appointment, Prescription, Medication } from "@/types";
import AppointmentModal from "@/components/AppointmentModal";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import {
  AUTH_CHANGE_EVENT,
  authApi,
  clearStoredAuth,
  familyApi,
  appointmentsApi,
  prescriptionsApi,
  getStoredToken,
} from "@/lib/api";
import {
  Users,
  Calendar,
  Clock,
  Bell,
  BellOff,
  HeartHandshake,
  Pill,
  Plus,
  CalendarCheck,
  PhoneCall,
  RotateCcw,
  Volume2,
  Lock,
  Pencil,
  Trash2,
  X,
  AlertCircle,
} from "lucide-react";

export default function FamilyPage() {
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [selectedMemberId, setSelectedMemberId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"appointments" | "prescriptions" | "profiles">("appointments");
  const [elderlyMode, setElderlyMode] = useState<boolean>(false);

  // Appointment Modal State
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState<boolean>(false);
  const [appointmentToReschedule, setAppointmentToReschedule] = useState<Appointment | null>(null);

  // Family Member Add/Edit Modal State
  const [isMemberModalOpen, setIsMemberModalOpen] = useState<boolean>(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [memberForm, setMemberForm] = useState({
    full_name: "",
    relationship: "Self" as FamilyMember["relationship"],
    date_of_birth: "",
    gender: "Male" as FamilyMember["gender"],
    blood_group: "",
    allergies: "",
    chronic_conditions: "",
    emergency_contact: "",
  });

  // Prescription Add Modal State
  const [isRxModalOpen, setIsRxModalOpen] = useState<boolean>(false);
  const [rxForm, setRxForm] = useState({
    member_id: "",
    doctor_name: "",
    hospital_name: "",
    prescribed_date: new Date().toISOString().split("T")[0],
    diagnosis: "",
    follow_up_date: "",
    notes: "",
    medName: "",
    medDosage: "",
    medFrequency: "Once daily",
    medTiming: "After Meals" as Medication["timing"],
    medDuration: "30 days",
  });

  const resetSessionState = () => {
    setFamilyMembers([]);
    setAppointments([]);
    setPrescriptions([]);
    setSelectedMemberId("all");
    setStatusFilter("all");
    setEditingMember(null);
    setAppointmentToReschedule(null);
    setIsAppointmentModalOpen(false);
    setIsMemberModalOpen(false);
    setIsRxModalOpen(false);
    setIsAuthenticated(false);
  };

  const loadLiveFamilyData = async () => {
    const token = getStoredToken();
    if (!token) {
      resetSessionState();
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorBanner(null);
    try {
      const meRes = await authApi.getMe();
      if (!meRes?.success || !meRes?.user) {
        clearStoredAuth();
        resetSessionState();
        return;
      }

      setIsAuthenticated(true);
      const [famRes, aptRes, rxRes] = await Promise.all([
        familyApi.getFamilyMembers(),
        appointmentsApi.getAppointments(),
        prescriptionsApi.getPrescriptions(),
      ]);

      setFamilyMembers(famRes?.data || []);
      setAppointments(aptRes?.data || []);
      setPrescriptions(rxRes?.data || []);
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403 || !getStoredToken()) {
        clearStoredAuth();
        resetSessionState();
      } else {
        setErrorBanner(err?.message || "Failed to load family health records from backend.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLiveFamilyData();

    const handleAuthSync = () => {
      loadLiveFamilyData();
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
    window.addEventListener("storage", handleAuthSync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthSync);
      window.removeEventListener("storage", handleAuthSync);
    };
  }, []);

  useBodyScrollLock(isMemberModalOpen || isRxModalOpen);

  // Filtered Lists
  const filteredAppointments = appointments.filter((apt) => {
    const matchesMember =
      selectedMemberId === "all" || String(apt.memberId) === String(selectedMemberId);
    const matchesStatus =
      statusFilter === "all" || apt.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesMember && matchesStatus;
  });

  const filteredPrescriptions = prescriptions.filter((rx) => {
    return selectedMemberId === "all" || String(rx.memberId) === String(selectedMemberId);
  });

  // Appointment Handlers
  const handleToggleReminder = async (appointmentId: string) => {
    const current = appointments.find((a) => String(a.id) === String(appointmentId));
    if (!current) return;
    const nextVal = !current.reminderEnabled;

    try {
      const res = await appointmentsApi.updateAppointment(appointmentId, {
        reminder_enabled: nextVal,
      });
      if (res.success && res.data) {
        setAppointments((prev) =>
          prev.map((a) => (String(a.id) === String(appointmentId) ? res.data : a))
        );
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to update reminder preference.");
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) return;
    try {
      const res = await appointmentsApi.cancelAppointment(appointmentId);
      if (res.success) {
        setAppointments((prev) =>
          prev.map((a) =>
            String(a.id) === String(appointmentId)
              ? { ...a, status: "Cancelled", reminderStatus: a.smsConsent ? "cancelled" : a.reminderStatus }
              : a
          )
        );
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to cancel appointment.");
    }
  };

  const handleMarkCompleted = async (appointmentId: string) => {
    try {
      const res = await appointmentsApi.updateAppointment(appointmentId, {
        status: "Completed",
      });
      if (res.success && res.data) {
        setAppointments((prev) =>
          prev.map((a) => (String(a.id) === String(appointmentId) ? res.data : a))
        );
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to update appointment status.");
    }
  };

  const handleSaveAppointment = async (data: any) => {
    setErrorBanner(null);
    try {
      if (data.action === "update_status") {
        const res = await appointmentsApi.updateAppointment(data.appointmentId, {
          status: "Rescheduled",
          appointment_date: data.appointmentDate,
          time_slot: data.timeSlot,
          sms_consent: data.smsConsent,
        });
        if (res.success && res.data) {
          setAppointments((prev) =>
            prev.map((a) => (String(a.id) === String(data.appointmentId) ? res.data : a))
          );
        }
      } else {
        const res = await appointmentsApi.createAppointment({
          member_id: Number(data.memberId),
          hospital_id: Number(data.hospitalId),
          doctor_name: data.doctorName,
          specialty: data.specialty,
          appointment_date: data.appointmentDate,
          time_slot: data.timeSlot,
          reason_for_visit: data.reasonForVisit,
          reminder_enabled: true,
          reminder_frequency: data.reminderFrequency,
          sms_consent: Boolean(data.smsConsent),
          patient_mobile: data.patientMobile,
          caregiver_assisted: data.caregiverAssisted,
        });
        if (res.success && res.data) {
          setAppointments((prev) => [res.data, ...prev]);
        }
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to save appointment to database.");
    } finally {
      setAppointmentToReschedule(null);
    }
  };

  // Family Member CRUD Handlers
  const openAddMemberModal = () => {
    setEditingMember(null);
    setMemberForm({
      full_name: "",
      relationship: "Self",
      date_of_birth: "",
      gender: "Male",
      blood_group: "",
      allergies: "",
      chronic_conditions: "",
      emergency_contact: "",
    });
    setIsMemberModalOpen(true);
  };

  const openEditMemberModal = (m: FamilyMember) => {
    setEditingMember(m);
    const dob = (m as any).date_of_birth
      ? String((m as any).date_of_birth).substring(0, 10)
      : "";
    setMemberForm({
      full_name: m.name,
      relationship: m.relationship,
      date_of_birth: dob,
      gender: m.gender,
      blood_group: m.bloodGroup || "",
      allergies: (m.allergies || []).join(", "),
      chronic_conditions: (m.chronicConditions || []).join(", "),
      emergency_contact: m.emergencyContact || "",
    });
    setIsMemberModalOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const payload = {
      full_name: memberForm.full_name.trim(),
      relationship: memberForm.relationship,
      date_of_birth: memberForm.date_of_birth || undefined,
      gender: memberForm.gender,
      blood_group: memberForm.blood_group.trim() || undefined,
      allergies: memberForm.allergies
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      chronic_conditions: memberForm.chronic_conditions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      emergency_contact: memberForm.emergency_contact.trim() || undefined,
    };

    try {
      if (editingMember) {
        const res = await familyApi.updateFamilyMember(editingMember.id, payload);
        if (res.success && res.data) {
          setFamilyMembers((prev) =>
            prev.map((m) => (String(m.id) === String(editingMember.id) ? res.data : m))
          );
        }
      } else {
        const res = await familyApi.createFamilyMember(payload);
        if (res.success && res.data) {
          setFamilyMembers((prev) => [...prev, res.data]);
        }
      }
      setIsMemberModalOpen(false);
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to save family member profile.");
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!confirm("Delete this family member profile and all linked appointments/prescriptions?")) return;
    try {
      await familyApi.deleteFamilyMember(memberId);
      setFamilyMembers((prev) => prev.filter((m) => String(m.id) !== String(memberId)));
      setAppointments((prev) => prev.filter((a) => String(a.memberId) !== String(memberId)));
      setPrescriptions((prev) => prev.filter((r) => String(r.memberId) !== String(memberId)));
      if (String(selectedMemberId) === String(memberId)) {
        setSelectedMemberId("all");
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to delete family member.");
    }
  };

  // Prescription CRUD Handlers
  const openAddRxModal = () => {
    setRxForm({
      member_id: familyMembers[0]?.id ? String(familyMembers[0].id) : "",
      doctor_name: "",
      hospital_name: "",
      prescribed_date: new Date().toISOString().split("T")[0],
      diagnosis: "",
      follow_up_date: "",
      notes: "",
      medName: "",
      medDosage: "",
      medFrequency: "Once daily",
      medTiming: "After Meals",
      medDuration: "30 days",
    });
    setIsRxModalOpen(true);
  };

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    try {
      const res = await prescriptionsApi.createPrescription({
        member_id: Number(rxForm.member_id),
        doctor_name: rxForm.doctor_name.trim(),
        hospital_name: rxForm.hospital_name.trim() || "Outpatient Clinic",
        prescribed_date: rxForm.prescribed_date,
        diagnosis: rxForm.diagnosis.trim(),
        follow_up_date: rxForm.follow_up_date || null,
        notes: rxForm.notes.trim(),
        medications: [
          {
            name: rxForm.medName.trim(),
            dosage: rxForm.medDosage.trim(),
            frequency: rxForm.medFrequency.trim(),
            timing: rxForm.medTiming,
            duration: rxForm.medDuration.trim(),
          },
        ],
      });
      if (res.success && res.data) {
        setPrescriptions((prev) => [res.data, ...prev]);
        setIsRxModalOpen(false);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to save prescription.");
    }
  };

  const handleDeletePrescription = async (rxId: string) => {
    if (!confirm("Delete this prescription record?")) return;
    try {
      await prescriptionsApi.deletePrescription(rxId);
      setPrescriptions((prev) => prev.filter((r) => String(r.id) !== String(rxId)));
    } catch (err: any) {
      setErrorBanner(err?.message || "Failed to delete prescription.");
    }
  };

  // Browser Web Speech readout for seniors
  const speakAppointment = (apt: Appointment) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const text = `Reminder for ${apt.memberName}. Appointment with ${apt.doctorName} on ${apt.appointmentDate} at ${apt.timeSlot}.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    } else {
      alert(`Reminder for ${apt.memberName}: Appointment on ${apt.appointmentDate} at ${apt.timeSlot}`);
    }
  };

  if (!loading && !isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">Sign In to Access Family Healthcare</h1>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Family profiles, appointments, and prescriptions are strictly private and encrypted per user account. Please sign in or create an account to manage your family&apos;s care.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-sm transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>Go to Official Login</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 ${elderlyMode ? "elderly-mode" : ""}`}>
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-900 via-slate-900 to-teal-950 rounded-3xl p-8 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
            <Users className="w-3.5 h-3.5" />
            <span>Module 2: Family Healthcare &amp; Elderly Appointment Care</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Centralized Family Health &amp; Caregiver Hub
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Manage real family profiles, consultations, and prescriptions stored securely in our PostgreSQL database. Includes Senior Assist Mode and browser audio readouts for elderly members.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={openAddMemberModal}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Family Member</span>
            </button>

            <button
              onClick={() => {
                setAppointmentToReschedule(null);
                setIsAppointmentModalOpen(true);
              }}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-xs shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Appointment</span>
            </button>

            <button
              onClick={() => setElderlyMode(!elderlyMode)}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                elderlyMode
                  ? "bg-amber-400 text-slate-900 border-amber-300 ring-2 ring-amber-300/40"
                  : "bg-white/10 text-white border-white/20 hover:bg-white/20"
              }`}
            >
              <HeartHandshake className="w-4 h-4" />
              <span>{elderlyMode ? "✓ Senior Mode Active" : "Enable Senior Assist View"}</span>
            </button>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{errorBanner}</span>
          </div>
          <button onClick={() => setErrorBanner(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* Family Member Quick Select Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Select Family Member
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {familyMembers.length} Registered Family Profile(s)
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2">
          <button
            onClick={() => setSelectedMemberId("all")}
            className={`px-4 py-3 rounded-2xl border text-xs font-bold shrink-0 transition-all ${
              selectedMemberId === "all"
                ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            All Members ({familyMembers.length})
          </button>

          {familyMembers.map((member) => (
            <button
              key={member.id}
              onClick={() => setSelectedMemberId(String(member.id))}
              className={`px-4 py-2.5 rounded-2xl border text-left shrink-0 transition-all flex items-center space-x-3 ${
                String(selectedMemberId) === String(member.id)
                  ? "border-teal-600 bg-teal-50 ring-2 ring-teal-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${member.avatarColor}`}>
                {member.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-bold text-slate-900">{member.name}</span>
                  {member.isElderly && (
                    <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-sm">
                      Senior
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 font-medium">
                  {member.relationship}{member.age !== null && member.age !== undefined ? ` • ${member.age} yrs` : ""}{member.bloodGroup ? ` • ${member.bloodGroup}` : ""}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-sm font-bold overflow-x-auto">
        <button
          onClick={() => setActiveTab("appointments")}
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors whitespace-nowrap ${
            activeTab === "appointments"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Appointments ({filteredAppointments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("prescriptions")}
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors whitespace-nowrap ${
            activeTab === "prescriptions"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Pill className="w-4 h-4" />
          <span>Prescription Vault ({filteredPrescriptions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("profiles")}
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors whitespace-nowrap ${
            activeTab === "profiles"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Medical Profiles ({familyMembers.length})</span>
        </button>
      </div>

      {/* Tab 1: Appointments List */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex flex-wrap gap-2">
              {["all", "upcoming", "completed", "rescheduled", "cancelled"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl capitalize transition-colors ${
                    statusFilter === st
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredAppointments.length > 0 ? (
              filteredAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 hover:shadow-md transition-shadow duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">{apt.memberName}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {apt.relationship}
                      </span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                          apt.status === "Upcoming"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : apt.status === "Rescheduled"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : apt.status === "Completed"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {apt.status}
                      </span>
                      {apt.smsConsent && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            apt.reminderStatus === "sent"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : apt.reminderStatus === "failed"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : apt.reminderStatus === "cancelled"
                              ? "bg-slate-100 text-slate-500 border-slate-200"
                              : "bg-teal-50 text-teal-800 border-teal-200"
                          }`}
                        >
                          {apt.reminderStatus === "sent"
                            ? "SMS Sent"
                            : apt.reminderStatus === "failed"
                            ? "SMS Failed"
                            : apt.reminderStatus === "cancelled"
                            ? "SMS Cancelled"
                            : "SMS Scheduled (24h prior)"}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs text-slate-600">
                      <p className="font-bold text-slate-800 text-sm">{apt.doctorName}</p>
                      <p className="text-slate-500">{apt.specialty} • {apt.hospitalName}</p>
                      {apt.reasonForVisit && (
                        <p className="italic text-slate-600">Reason: &quot;{apt.reasonForVisit}&quot;</p>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 min-w-[200px] space-y-1.5 text-xs">
                    <div className="flex items-center space-x-2 text-slate-700 font-bold">
                      <Calendar className="w-4 h-4 text-teal-600" />
                      <span>{apt.appointmentDate}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-slate-700 font-bold">
                      <Clock className="w-4 h-4 text-teal-600" />
                      <span>{apt.timeSlot}</span>
                    </div>
                    <button
                      onClick={() => speakAppointment(apt)}
                      className="mt-2 flex items-center space-x-1.5 text-teal-700 font-bold hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Voice Readout</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
                    <button
                      onClick={() => handleToggleReminder(apt.id)}
                      className={`flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        apt.reminderEnabled
                          ? "bg-teal-50 text-teal-800 border-teal-200"
                          : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}
                    >
                      {apt.reminderEnabled ? <Bell className="w-3.5 h-3.5 text-teal-600" /> : <BellOff className="w-3.5 h-3.5" />}
                      <span>{apt.reminderEnabled ? "In-App Reminder ON" : "Reminder OFF"}</span>
                    </button>

                    {apt.status !== "Cancelled" && apt.status !== "Completed" && (
                      <button
                        onClick={() => {
                          setAppointmentToReschedule(apt);
                          setIsAppointmentModalOpen(true);
                        }}
                        className="flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </button>
                    )}

                    {(apt.status === "Upcoming" || apt.status === "Rescheduled") && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleMarkCompleted(apt.id)}
                          className="flex-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          Mark Done
                        </button>
                        <button
                          onClick={() => handleCancelAppointment(apt.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-6 space-y-2">
                <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-800">No Appointments Found</p>
                <p className="text-xs text-slate-500">
                  Add a family member first, then click &quot;Schedule Appointment&quot; to create a verified visit.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Prescription Vault */}
      {activeTab === "prescriptions" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={openAddRxModal}
              disabled={familyMembers.length === 0}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Add Prescription Record</span>
            </button>
          </div>

          {filteredPrescriptions.length > 0 ? (
            filteredPrescriptions.map((rx) => (
              <div key={rx.id} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">
                      Prescription for {rx.memberName}
                    </h4>
                    <p className="text-xs text-slate-500">
                      Prescribed by {rx.doctorName} • {rx.hospitalName} • Date: {rx.date}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs bg-teal-50 text-teal-800 font-bold px-3 py-1 rounded-full border border-teal-200">
                      Diagnosis: {rx.diagnosis}
                    </span>
                    <button
                      onClick={() => handleDeletePrescription(rx.id)}
                      title="Delete prescription"
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="p-3 whitespace-nowrap">Medicine Name</th>
                        <th className="p-3 whitespace-nowrap">Dosage</th>
                        <th className="p-3 whitespace-nowrap">Frequency</th>
                        <th className="p-3 whitespace-nowrap">Timing</th>
                        <th className="p-3 whitespace-nowrap">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rx.medications.map((med, mIdx) => (
                        <tr key={mIdx} className="hover:bg-slate-50/50">
                          <td className="p-3 font-bold text-slate-900">{med.name}</td>
                          <td className="p-3 text-slate-600">{med.dosage}</td>
                          <td className="p-3 text-slate-600">{med.frequency}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                              {med.timing}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600">{med.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span><strong>Instructions:</strong> {rx.notes || "Follow doctor schedule."}</span>
                  {rx.followUpDate && (
                    <span className="text-teal-800 font-bold">Follow-up due: {rx.followUpDate}</span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-6 space-y-2">
              <Pill className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No Prescriptions Saved</p>
              <p className="text-xs text-slate-500">Click &quot;Add Prescription Record&quot; above to save medications to your family vault.</p>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Profiles & Chronic Conditions */}
      {activeTab === "profiles" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={openAddMemberModal}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add Family Profile</span>
            </button>
          </div>

          {familyMembers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {familyMembers.map((member) => (
                <div key={member.id} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base ${member.avatarColor}`}>
                        {member.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center space-x-1.5">
                          <h4 className="text-base font-bold text-slate-900">{member.name}</h4>
                          {member.isElderly && (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded">
                              Senior 60+
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {member.relationship}
                          {member.age !== null && member.age !== undefined ? ` • ${member.age} yrs` : ""}
                          {member.bloodGroup ? ` • Blood: ${member.bloodGroup}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex space-x-1">
                      <button
                        onClick={() => openEditMemberModal(member)}
                        title="Edit profile"
                        className="p-1.5 text-slate-400 hover:text-teal-600 rounded-lg hover:bg-teal-50"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteMember(member.id)}
                        title="Delete profile"
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="font-bold text-slate-700 block">Chronic Conditions:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {member.chronicConditions?.length > 0 ? (
                          member.chronicConditions.map((cond) => (
                            <span key={cond} className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-md font-medium">
                              {cond}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400">None listed</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="font-bold text-slate-700 block mt-2">Known Allergies:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {member.allergies?.length > 0 ? (
                          member.allergies.map((alg) => (
                            <span key={alg} className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-md font-medium">
                              ⚠ {alg}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400">None reported</span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-600">
                      <span>Emergency Contact:</span>
                      {member.emergencyContact ? (
                        <a href={`tel:${member.emergencyContact}`} className="font-bold text-teal-700 flex items-center space-x-1">
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>{member.emergencyContact}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-6 space-y-2">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No Family Member Profiles Created Yet</p>
              <p className="text-xs text-slate-500">Click &quot;Add Family Profile&quot; above to add yourself or your family members.</p>
            </div>
          )}
        </div>
      )}

      {/* Appointment Modal */}
      {isAppointmentModalOpen && (
        <AppointmentModal
          isOpen={isAppointmentModalOpen}
          onClose={() => {
            setIsAppointmentModalOpen(false);
            setAppointmentToReschedule(null);
          }}
          familyMembers={familyMembers}
          appointmentToReschedule={appointmentToReschedule}
          onSaveAppointment={handleSaveAppointment}
        />
      )}

      {/* Family Member Add/Edit Modal */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 !mt-0 z-[100] overflow-hidden overscroll-none bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] supports-[height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-lg font-bold min-w-0">
                {editingMember ? "Edit Family Member" : "Add Family Member"}
              </h3>
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="p-5 sm:p-6 space-y-4 text-xs flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={memberForm.full_name}
                    onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Relationship *</label>
                  <select
                    value={memberForm.relationship}
                    onChange={(e) => setMemberForm({ ...memberForm, relationship: e.target.value as any })}
                    className="w-full min-w-0 max-w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    {["Self", "Father", "Mother", "Spouse", "Child", "Grandfather", "Grandmother"].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Date of Birth *</label>
                  <input
                    required
                    type="date"
                    value={memberForm.date_of_birth}
                    onChange={(e) => setMemberForm({ ...memberForm, date_of_birth: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Gender *</label>
                  <select
                    value={memberForm.gender}
                    onChange={(e) => setMemberForm({ ...memberForm, gender: e.target.value as any })}
                    className="w-full min-w-0 max-w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Blood Group</label>
                  <input
                    type="text"
                    placeholder="e.g. O+"
                    value={memberForm.blood_group}
                    onChange={(e) => setMemberForm({ ...memberForm, blood_group: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Allergies (comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Peanuts"
                  value={memberForm.allergies}
                  onChange={(e) => setMemberForm({ ...memberForm, allergies: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Chronic Conditions (comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Hypertension, Type 2 Diabetes"
                  value={memberForm.chronic_conditions}
                  onChange={(e) => setMemberForm({ ...memberForm, chronic_conditions: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Emergency Contact Phone</label>
                <input
                  type="text"
                  placeholder="+91 98XXXXXXXX"
                  value={memberForm.emergency_contact}
                  onChange={(e) => setMemberForm({ ...memberForm, emergency_contact: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setIsMemberModalOpen(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-600 text-white rounded-xl font-bold">
                  {editingMember ? "Save Changes" : "Create Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Prescription Modal */}
      {isRxModalOpen && (
        <div className="fixed inset-0 !mt-0 z-[100] overflow-hidden overscroll-none bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] supports-[height:90dvh]:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-lg font-bold min-w-0">Add Prescription Record</h3>
              <button
                type="button"
                onClick={() => setIsRxModalOpen(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePrescription} className="p-5 sm:p-6 space-y-3 text-xs flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Family Member *</label>
                  <select
                    required
                    value={rxForm.member_id}
                    onChange={(e) => setRxForm({ ...rxForm, member_id: e.target.value })}
                    className="w-full min-w-0 max-w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    {familyMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.relationship})</option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Doctor Name *</label>
                  <input
                    required
                    type="text"
                    value={rxForm.doctor_name}
                    onChange={(e) => setRxForm({ ...rxForm, doctor_name: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Hospital / Clinic</label>
                  <input
                    type="text"
                    value={rxForm.hospital_name}
                    onChange={(e) => setRxForm({ ...rxForm, hospital_name: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Diagnosis *</label>
                  <input
                    required
                    type="text"
                    value={rxForm.diagnosis}
                    onChange={(e) => setRxForm({ ...rxForm, diagnosis: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Prescribed Date *</label>
                  <input
                    required
                    type="date"
                    value={rxForm.prescribed_date}
                    onChange={(e) => setRxForm({ ...rxForm, prescribed_date: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">Follow-up Date</label>
                  <input
                    type="date"
                    value={rxForm.follow_up_date}
                    onChange={(e) => setRxForm({ ...rxForm, follow_up_date: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="font-bold text-slate-800 block">Primary Prescribed Medication</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    type="text"
                    placeholder="Medicine Name *"
                    value={rxForm.medName}
                    onChange={(e) => setRxForm({ ...rxForm, medName: e.target.value })}
                    className="w-full min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Dosage (e.g. 500mg) *"
                    value={rxForm.medDosage}
                    onChange={(e) => setRxForm({ ...rxForm, medDosage: e.target.value })}
                    className="w-full min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Frequency (e.g. Twice daily) *"
                    value={rxForm.medFrequency}
                    onChange={(e) => setRxForm({ ...rxForm, medFrequency: e.target.value })}
                    className="w-full min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <select
                    value={rxForm.medTiming}
                    onChange={(e) => setRxForm({ ...rxForm, medTiming: e.target.value as any })}
                    className="w-full min-w-0 max-w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Before Meals">Before Meals</option>
                    <option value="After Meals">After Meals</option>
                    <option value="With Food">With Food</option>
                    <option value="Bedtime">Bedtime</option>
                  </select>
                </div>
                <input
                  required
                  type="text"
                  placeholder="Duration (e.g. 14 days)"
                  value={rxForm.medDuration}
                  onChange={(e) => setRxForm({ ...rxForm, medDuration: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Special Doctor Instructions</label>
                <input
                  type="text"
                  value={rxForm.notes}
                  onChange={(e) => setRxForm({ ...rxForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setIsRxModalOpen(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-600 text-white rounded-xl font-bold">
                  Save Prescription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
