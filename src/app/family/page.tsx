"use client";

import React, { useState, useEffect } from "react";
import { FamilyMember, Appointment, Prescription } from "@/types";
import { 
  initialFamilyMembers, 
  initialAppointments, 
  initialPrescriptions 
} from "@/data/familyData";
import AppointmentModal from "@/components/AppointmentModal";
import { familyApi, appointmentsApi, prescriptionsApi } from "@/lib/api";
import { 
  Users, 
  Calendar, 
  Clock, 
  Bell, 
  BellOff, 
  HeartHandshake, 
  Pill, 
  Plus, 
  CheckCircle2, 
  CalendarCheck, 
  MapPin, 
  PhoneCall, 
  FileText, 
  RotateCcw, 
  XCircle, 
  AlertCircle,
  Volume2
} from "lucide-react";

export default function FamilyPage() {
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(initialFamilyMembers);
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  
  const [selectedMemberId, setSelectedMemberId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState<boolean>(false);
  const [appointmentToReschedule, setAppointmentToReschedule] = useState<Appointment | null>(null);
  const [activeTab, setActiveTab] = useState<"appointments" | "prescriptions" | "profiles">("appointments");
  const [elderlyMode, setElderlyMode] = useState<boolean>(false);

  // Load live family members, appointments, and prescriptions from Express backend
  useEffect(() => {
    async function loadLiveFamilyData() {
      try {
        const [famRes, aptRes, rxRes] = await Promise.allSettled([
          familyApi.getFamilyMembers(),
          appointmentsApi.getAppointments(),
          prescriptionsApi.getPrescriptions(),
        ]);

        if (famRes.status === "fulfilled" && famRes.value?.success && famRes.value.data?.length > 0) {
          setFamilyMembers(famRes.value.data);
        }
        if (aptRes.status === "fulfilled" && aptRes.value?.success && aptRes.value.data?.length > 0) {
          setAppointments(aptRes.value.data);
        }
        if (rxRes.status === "fulfilled" && rxRes.value?.success && rxRes.value.data?.length > 0) {
          setPrescriptions(rxRes.value.data);
        }
      } catch (err) {
        console.warn("Using default reference family data:", err);
      }
    }
    loadLiveFamilyData();
  }, []);

  // Filtered Appointments
  const filteredAppointments = appointments.filter((apt) => {
    const matchesMember = selectedMemberId === "all" || apt.memberId === selectedMemberId;
    const matchesStatus = statusFilter === "all" || apt.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesMember && matchesStatus;
  });

  // Filtered Prescriptions
  const filteredPrescriptions = prescriptions.filter((rx) => {
    return selectedMemberId === "all" || rx.memberId === selectedMemberId;
  });

  // Action handlers
  const handleToggleReminder = async (appointmentId: string) => {
    const current = appointments.find((a) => a.id === appointmentId);
    const nextVal = !current?.reminderEnabled;
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId ? { ...a, reminderEnabled: nextVal } : a
      )
    );
    try {
      await appointmentsApi.updateAppointment(appointmentId, { reminder_enabled: nextVal });
    } catch (_) {}
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (confirm("Are you sure you want to cancel this appointment?")) {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId ? { ...a, status: "Cancelled" } : a
        )
      );
      try {
        await appointmentsApi.cancelAppointment(appointmentId);
      } catch (_) {}
    }
  };

  const handleMarkCompleted = async (appointmentId: string) => {
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId ? { ...a, status: "Completed" } : a
      )
    );
    try {
      await appointmentsApi.updateAppointment(appointmentId, { status: "Completed" });
    } catch (_) {}
  };

  const handleSaveAppointment = async (data: any) => {
    if (data.action === "update_status") {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === data.appointmentId
            ? {
                ...a,
                status: "Rescheduled",
                appointmentDate: data.appointmentDate,
                timeSlot: data.timeSlot,
              }
            : a
        )
      );
      try {
        await appointmentsApi.updateAppointment(data.appointmentId, {
          status: "Rescheduled",
          appointment_date: data.appointmentDate,
          time_slot: data.timeSlot,
        });
      } catch (_) {}
    } else {
      const newApt: Appointment = {
        id: `apt-${Date.now()}`,
        memberId: data.memberId,
        memberName: data.memberName,
        relationship: data.relationship,
        doctorName: data.doctorName,
        specialty: data.specialty,
        hospitalName: data.hospitalName,
        hospitalAddress: data.hospitalAddress,
        appointmentDate: data.appointmentDate,
        timeSlot: data.timeSlot,
        status: "Upcoming",
        reasonForVisit: data.reasonForVisit,
        reminderEnabled: true,
        reminderFrequency: data.reminderFrequency,
        caregiverAssisted: data.caregiverAssisted,
      };
      setAppointments([newApt, ...appointments]);
      try {
        await appointmentsApi.createAppointment({
          member_id: Number(data.memberId) || 1,
          hospital_id: Number(data.hospitalId) || 1,
          doctor_name: data.doctorName,
          specialty: data.specialty,
          appointment_date: data.appointmentDate,
          time_slot: data.timeSlot,
          reason_for_visit: data.reasonForVisit,
          reminder_enabled: true,
          reminder_frequency: data.reminderFrequency,
          caregiver_assisted: data.caregiverAssisted,
        });
      } catch (_) {}
    }
    setAppointmentToReschedule(null);
  };

  // Voice readout simulation for seniors
  const speakAppointment = (apt: Appointment) => {
    if ("speechSynthesis" in window) {
      const text = `Reminder for ${apt.memberName}. You have an upcoming appointment with ${apt.doctorName} on ${apt.appointmentDate} at ${apt.timeSlot}.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    } else {
      alert(`Voice alert for ${apt.memberName}: Appointment on ${apt.appointmentDate} at ${apt.timeSlot}`);
    }
  };

  return (
    <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 ${elderlyMode ? "elderly-mode" : ""}`}>
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-900 via-slate-900 to-teal-950 rounded-3xl p-8 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
            <Users className="w-3.5 h-3.5" />
            <span>Module 2: Family Healthcare & Elderly Appointment Care</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Centralized Family Health & Caregiver Hub
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Manage consultations, follow-up dates, and prescriptions for aging parents and children. 
            Automated SMS & audio reminders ensure elderly members never miss crucial checkups.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => {
                setAppointmentToReschedule(null);
                setIsAppointmentModalOpen(true);
              }}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-xs shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule New Appointment</span>
            </button>

            <button
              onClick={() => setElderlyMode(!elderlyMode)}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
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

      {/* Family Member Quick Select Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Select Family Member
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {familyMembers.length} Registered Family Profiles
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2">
          {/* All Members Option */}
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
              onClick={() => setSelectedMemberId(member.id)}
              className={`px-4 py-2.5 rounded-2xl border text-left shrink-0 transition-all flex items-center space-x-3 ${
                selectedMemberId === member.id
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
                  {member.relationship} • {member.age} yrs • {member.bloodGroup}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Sub Tabs: Appointments vs Prescriptions vs Profiles */}
      <div className="flex border-b border-slate-200 space-x-6 text-sm font-bold">
        <button
          onClick={() => setActiveTab("appointments")}
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
            activeTab === "appointments"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Scheduled Appointments ({filteredAppointments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("prescriptions")}
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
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
          className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
            activeTab === "profiles"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Medical Profiles & Conditions</span>
        </button>
      </div>

      {/* Tab 1: Appointments List */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          
          {/* Status Filter */}
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex space-x-2">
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

          {/* Cards */}
          <div className="space-y-4">
            {filteredAppointments.length > 0 ? (
              filteredAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 hover:shadow-md transition-shadow duration-200 flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  {/* Left: Patient and Date Info */}
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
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
                    </div>

                    <div className="space-y-1 text-xs text-slate-600">
                      <p className="font-bold text-slate-800 text-sm">{apt.doctorName}</p>
                      <p className="text-slate-500">{apt.specialty} • {apt.hospitalName}</p>
                      <p className="italic text-slate-600">Complaint: &quot;{apt.reasonForVisit}&quot;</p>
                    </div>
                  </div>

                  {/* Middle: Appointment Schedule */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 min-w-[200px] space-y-1.5 text-xs">
                    <div className="flex items-center space-x-2 text-slate-700 font-bold">
                      <Calendar className="w-4 h-4 text-teal-600" />
                      <span>{apt.appointmentDate}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-slate-700 font-bold">
                      <Clock className="w-4 h-4 text-teal-600" />
                      <span>{apt.timeSlot}</span>
                    </div>

                    {/* Voice Readout for elderly */}
                    <button
                      onClick={() => speakAppointment(apt)}
                      className="mt-2 flex items-center space-x-1.5 text-teal-700 font-bold hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Listen to Audio Reminder</span>
                    </button>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
                    {/* Toggle Reminder */}
                    <button
                      onClick={() => handleToggleReminder(apt.id)}
                      className={`flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        apt.reminderEnabled
                          ? "bg-teal-50 text-teal-800 border-teal-200"
                          : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}
                    >
                      {apt.reminderEnabled ? <Bell className="w-3.5 h-3.5 text-teal-600" /> : <BellOff className="w-3.5 h-3.5" />}
                      <span>{apt.reminderEnabled ? "Reminder Active" : "Reminders Muted"}</span>
                    </button>

                    {/* Reschedule */}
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

                    {/* Mark Complete or Cancel */}
                    {apt.status === "Upcoming" && (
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
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-6">
                <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-800">No appointments found matching this filter.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Prescription Vault */}
      {activeTab === "prescriptions" && (
        <div className="space-y-6">
          {filteredPrescriptions.map((rx) => (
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
                <div className="text-xs bg-teal-50 text-teal-800 font-bold px-3 py-1 rounded-full border border-teal-200">
                  Diagnosis: {rx.diagnosis}
                </div>
              </div>

              {/* Medications Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-3">Medicine Name</th>
                      <th className="p-3">Dosage</th>
                      <th className="p-3">Frequency</th>
                      <th className="p-3">Timing</th>
                      <th className="p-3">Duration</th>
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

              {/* Instructions and Follow-up */}
              <div className="p-3.5 rounded-2xl bg-slate-50 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span><strong>Special Doctor Instructions:</strong> {rx.notes}</span>
                <span className="text-teal-800 font-bold">Follow-up due: {rx.followUpDate}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Profiles & Chronic Conditions */}
      {activeTab === "profiles" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {familyMembers.map((member) => (
            <div key={member.id} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <div className="flex items-center space-x-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base ${member.avatarColor}`}>
                  {member.name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">{member.name}</h4>
                  <p className="text-xs text-slate-500">
                    {member.relationship} • {member.age} yrs • Blood: <strong>{member.bloodGroup}</strong>
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-bold text-slate-700 block">Chronic Conditions:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {member.chronicConditions.map((cond) => (
                      <span key={cond} className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-md font-medium">
                        {cond}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-700 block mt-2">Known Drug/Food Allergies:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {member.allergies.length > 0 ? (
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
                  <span>Emergency Caregiver:</span>
                  <a href={`tel:${member.emergencyContact}`} className="font-bold text-teal-700 flex items-center space-x-1">
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>{member.emergencyContact}</span>
                  </a>
                </div>
              </div>
            </div>
          ))}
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

    </div>
  );
}
