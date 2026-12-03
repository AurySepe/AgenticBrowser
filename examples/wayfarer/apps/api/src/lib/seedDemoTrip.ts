import type { PrismaClient } from "../generated/prisma/client.js";

export async function seedDemoTripForUser(prisma: PrismaClient, userId: string): Promise<void> {
  await prisma.trip.create({
    data: {
      userId,
      title: "Lisbon Autumn Escape",
      destination: "Lisbon, Portugal",
      startDate: "2026-10-15",
      endDate: "2026-10-17",
      currency: "EUR",
      budgetLimit: 750,
      days: {
        create: [
          {
            dayNumber: 1,
            date: "2026-10-15",
            title: "Arrival & Check-in",
            weather: "SUNNY",
            activities: {
              create: [
                {
                  title: "Flight Arrival (LIS Airport)",
                  notes: "Terminal 1, direct metro red line to city center.",
                  location: "Humberto Delgado Airport",
                  startTime: "09:30",
                  endTime: "10:30",
                  category: "TRANSPORT",
                  estimatedCost: 180,
                  booked: true,
                  position: 0,
                },
                {
                  title: "Check-in at Hotel Alma Baixa",
                  notes: "Confirmed reservation #ALM-8821, breakfast included.",
                  location: "Baixa-Chiado",
                  startTime: "11:30",
                  endTime: "12:30",
                  category: "STAY",
                  estimatedCost: 340,
                  booked: true,
                  position: 1,
                },
              ],
            },
          },
          {
            dayNumber: 2,
            date: "2026-10-16",
            title: "Full Day in Lisbon",
            weather: "RAINY",
          },
          {
            dayNumber: 3,
            date: "2026-10-17",
            title: "Departure",
            weather: "SUNNY",
            activities: {
              create: [
                {
                  title: "Airport Transfer & Return Flight",
                  notes: "Arrive 2 hours before departure.",
                  location: "Humberto Delgado Airport",
                  startTime: "16:30",
                  endTime: "18:30",
                  category: "TRANSPORT",
                  estimatedCost: 25,
                  booked: true,
                  position: 0,
                },
              ],
            },
          },
        ],
      },
      checklist: {
        create: [
          {
            label: "Check airline carry-on baggage limits",
            category: "Admin",
            checked: false,
            position: 0,
          },
        ],
      },
    },
  });
}
