import { NextResponse } from "next/server";
import { initialHospitals } from "@/data/hospitalsData";
import { Hospital, BudgetTier } from "@/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.toLowerCase() || "";
  const budgetTier = searchParams.get("budgetTier") as BudgetTier | null;
  const specialty = searchParams.get("specialty") || "";
  const emergency = searchParams.get("emergency") === "true";
  const cashless = searchParams.get("cashless") === "true";
  const maxBudget = Number(searchParams.get("maxBudget")) || 0;
  const sortBy = searchParams.get("sortBy") || "rating"; // 'rating', 'distance', 'cost'

  let filtered: Hospital[] = [...initialHospitals];

  if (query) {
    filtered = filtered.filter(
      (h) =>
        h.name.toLowerCase().includes(query) ||
        h.locality.toLowerCase().includes(query) ||
        h.specialties.some((s) => s.toLowerCase().includes(query))
    );
  }

  if (budgetTier) {
    filtered = filtered.filter((h) => h.budgetTier === budgetTier);
  }

  if (specialty) {
    filtered = filtered.filter((h) =>
      h.specialties.some((s) => s.toLowerCase() === specialty.toLowerCase())
    );
  }

  if (emergency) {
    filtered = filtered.filter((h) => h.emergency24x7);
  }

  if (cashless) {
    filtered = filtered.filter((h) => h.cashlessInsurance);
  }

  if (maxBudget > 0) {
    filtered = filtered.filter((h) => h.consultationFee <= maxBudget);
  }

  // Sorting
  if (sortBy === "rating") {
    filtered.sort((a, b) => b.rating - a.rating);
  } else if (sortBy === "distance") {
    filtered.sort((a, b) => a.distanceKm - b.distanceKm);
  } else if (sortBy === "cost") {
    filtered.sort((a, b) => a.consultationFee - b.consultationFee);
  }

  return NextResponse.json({
    success: true,
    count: filtered.length,
    hospitals: filtered,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { hospitalId, procedureName, roomType, stayDays = 2 } = body;

    const hospital = initialHospitals.find((h) => h.id === hospitalId);
    if (!hospital) {
      return NextResponse.json({ error: "Hospital not found" }, { status: 404 });
    }

    const procedure = hospital.treatmentCosts[procedureName] || {
      procedureName: procedureName || "General Treatment",
      minCost: hospital.consultationFee * 10,
      maxCost: hospital.consultationFee * 25,
      averageCost: hospital.consultationFee * 15,
      consultationFee: hospital.consultationFee,
      diagnosticCostEst: 2000,
      roomRentPerDay: hospital.budgetTier === "Premium" ? 8000 : hospital.budgetTier === "Moderate" ? 3500 : 1500,
    };

    let roomMultiplier = 1;
    if (roomType === "Single Private") roomMultiplier = 1.4;
    else if (roomType === "Deluxe Suite") roomMultiplier = 2.0;
    else if (roomType === "General Shared") roomMultiplier = 0.8;

    const totalRoomCost = procedure.roomRentPerDay * stayDays * roomMultiplier;
    const estimatedMin = Math.round(procedure.minCost + totalRoomCost * 0.8);
    const estimatedMax = Math.round(procedure.maxCost + totalRoomCost * 1.2);
    const estimatedAverage = Math.round(procedure.averageCost + totalRoomCost);

    return NextResponse.json({
      success: true,
      hospitalName: hospital.name,
      procedureName: procedure.procedureName,
      budgetTier: hospital.budgetTier,
      breakdown: {
        baseProcedureCost: procedure.averageCost,
        consultationFee: procedure.consultationFee,
        diagnosticTests: procedure.diagnosticCostEst,
        roomRentPerDay: Math.round(procedure.roomRentPerDay * roomMultiplier),
        stayDays,
        totalRoomCost,
        estimatedMinTotal: estimatedMin,
        estimatedMaxTotal: estimatedMax,
        estimatedAverageTotal: estimatedAverage,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
