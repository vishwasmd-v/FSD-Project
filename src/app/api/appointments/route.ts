import { NextResponse } from "next/server";
import { initialAppointments, initialFamilyMembers } from "@/data/familyData";
import { Appointment } from "@/types";

let appointmentsStore: Appointment[] = [...initialAppointments];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const memberId = searchParams.get("memberId");
  const status = searchParams.get("status");

  let filtered = [...appointmentsStore];

  if (memberId && memberId !== "all") {
    filtered = filtered.filter((a) => a.memberId === memberId);
  }

  if (status && status !== "all") {
    filtered = filtered.filter((a) => a.status.toLowerCase() === status.toLowerCase());
  }

  return NextResponse.json({
    success: true,
    appointments: filtered,
    familyMembers: initialFamilyMembers,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "create") {
      const {
        memberId,
        memberName,
        relationship,
        doctorName,
        specialty,
        hospitalName,
        hospitalAddress,
        appointmentDate,
        timeSlot,
        reasonForVisit,
        reminderFrequency,
        caregiverAssisted,
      } = body;

      const newAppointment: Appointment = {
        id: `apt-${Date.now()}`,
        memberId,
        memberName,
        relationship: relationship || "Family Member",
        doctorName,
        specialty: specialty || "General Medicine",
        hospitalName,
        hospitalAddress: hospitalAddress || "City Medical Center",
        appointmentDate,
        timeSlot,
        status: "Upcoming",
        reasonForVisit,
        reminderEnabled: true,
        reminderFrequency: reminderFrequency || "Both",
        caregiverAssisted: Boolean(caregiverAssisted),
      };

      appointmentsStore = [newAppointment, ...appointmentsStore];

      return NextResponse.json({
        success: true,
        message: "Appointment successfully scheduled with active reminders!",
        appointment: newAppointment,
      });
    }

    if (action === "update_status") {
      const { appointmentId, newStatus, newDate, newTimeSlot } = body;
      const index = appointmentsStore.findIndex((a) => a.id === appointmentId);
      if (index === -1) {
        return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
      }

      appointmentsStore[index] = {
        ...appointmentsStore[index],
        status: newStatus,
        ...(newDate ? { appointmentDate: newDate } : {}),
        ...(newTimeSlot ? { timeSlot: newTimeSlot } : {}),
      };

      return NextResponse.json({
        success: true,
        message: `Appointment ${newStatus.toLowerCase()} successfully`,
        appointment: appointmentsStore[index],
      });
    }

    if (action === "toggle_reminder") {
      const { appointmentId, reminderEnabled } = body;
      const index = appointmentsStore.findIndex((a) => a.id === appointmentId);
      if (index === -1) {
        return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
      }

      appointmentsStore[index] = {
        ...appointmentsStore[index],
        reminderEnabled,
      };

      return NextResponse.json({
        success: true,
        message: reminderEnabled ? "Reminders activated" : "Reminders muted",
        appointment: appointmentsStore[index],
      });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
