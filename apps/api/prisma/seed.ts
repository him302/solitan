import { AppointmentStatus, EntrySource, EntryState, PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';

/**
 * Deterministic development seed. Idempotent (upsert by fixed UUIDs) and respects
 * INV-OWNER: every salon owner has a matching active SalonStaff(owner) row. No customer
 * activity (no queue entries) is created. Multiple Raipur salons for realistic discovery.
 */
const prisma = new PrismaClient();

// Fixed ids keep the seed deterministic and re-runnable.
const ID = {
  // Users
  admin: '00000000-0000-4000-8000-000000000001',
  owner: '00000000-0000-4000-8000-000000000002',
  staff: '00000000-0000-4000-8000-000000000003',
  newOwner: '00000000-0000-4000-8000-000000000004',
  owner2: '00000000-0000-4000-8000-000000000005',
  owner3: '00000000-0000-4000-8000-000000000006',
  owner4: '00000000-0000-4000-8000-000000000007',
  owner5: '00000000-0000-4000-8000-000000000008',
  customer: '00000000-0000-4000-8000-000000000009',
  staff2: '00000000-0000-4000-8000-00000000000a',

  // Salon 1 — Soliton Demo Salon (MG Road)
  salon1: '00000000-0000-4000-8000-000000000010',
  salon1OwnerStaff: '00000000-0000-4000-8000-000000000020',
  salon1Staff: '00000000-0000-4000-8000-000000000021',
  salon1Staff2: '00000000-0000-4000-8000-000000000026',
  salon1SvcHaircut: '00000000-0000-4000-8000-000000000030',
  salon1SvcBeard: '00000000-0000-4000-8000-000000000031',
  salon1SvcColor: '00000000-0000-4000-8000-000000000032',
  salon1Chair1: '00000000-0000-4000-8000-000000000040',
  salon1Chair2: '00000000-0000-4000-8000-000000000041',
  salon1Queue: '00000000-0000-4000-8000-000000000050',

  // Salon 2 — Looks Unisex Salon (Pandri)
  salon2: '00000000-0000-4000-8000-000000000011',
  salon2OwnerStaff: '00000000-0000-4000-8000-000000000022',
  salon2SvcHaircut: '00000000-0000-4000-8000-000000000033',
  salon2SvcFacial: '00000000-0000-4000-8000-000000000034',
  salon2SvcSpa: '00000000-0000-4000-8000-000000000035',
  salon2SvcShave: '00000000-0000-4000-8000-000000000036',
  salon2Queue: '00000000-0000-4000-8000-000000000051',

  // Salon 3 — Raipur Cuts (Telibandha)
  salon3: '00000000-0000-4000-8000-000000000012',
  salon3OwnerStaff: '00000000-0000-4000-8000-000000000023',
  salon3SvcHaircut: '00000000-0000-4000-8000-000000000037',
  salon3SvcBeard: '00000000-0000-4000-8000-000000000038',
  salon3Queue: '00000000-0000-4000-8000-000000000052',

  // Salon 4 — Glamour Studio (Shankar Nagar)
  salon4: '00000000-0000-4000-8000-000000000013',
  salon4OwnerStaff: '00000000-0000-4000-8000-000000000024',
  salon4SvcBridal: '00000000-0000-4000-8000-000000000039',
  salon4SvcMakeup: '00000000-0000-4000-8000-00000000003a',
  salon4SvcHairSpa: '00000000-0000-4000-8000-00000000003b',
  salon4SvcHaircut: '00000000-0000-4000-8000-00000000003c',
  salon4Queue: '00000000-0000-4000-8000-000000000053',

  // Salon 5 — Trim & Tone (Devendra Nagar) — no hours configured
  salon5: '00000000-0000-4000-8000-000000000014',
  salon5OwnerStaff: '00000000-0000-4000-8000-000000000025',
  salon5SvcHaircut: '00000000-0000-4000-8000-00000000003d',
  salon5SvcInactive: '00000000-0000-4000-8000-00000000003e',
  salon5Queue: '00000000-0000-4000-8000-000000000054',
} as const;

// Raipur coordinates for different salons.
const COORDS = {
  mgRoad: { lon: 81.6296, lat: 21.2514 },
  pandri: { lon: 81.6355, lat: 21.2458 },
  telibandha: { lon: 81.644, lat: 21.24 },
  shankarNagar: { lon: 81.6195, lat: 21.257 },
  devendraNagar: { lon: 81.613, lat: 21.249 },
};

/**
 * DEV-ONLY credential for every seeded account. It exists so the apps can sign in locally;
 * it is not a secret and must never be used outside local development.
 */
const DEV_PASSWORD = 'Passw0rd!dev';

async function main(): Promise<void> {
  // The seed creates an admin and owners that all share DEV_PASSWORD. Refuse to plant
  // those accounts in a production database.
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Refusing to seed: NODE_ENV=production. The seed creates accounts with a shared dev password.',
    );
  }
  const passwordHash = await hash(DEV_PASSWORD);

  // === Users ===
  const users = [
    { id: ID.admin, email: 'admin@soliton.local', name: 'Platform Admin', role: 'admin' as const },
    { id: ID.owner, email: 'owner@soliton.local', name: 'Salon Owner', role: 'owner' as const },
    { id: ID.staff, email: 'staff@soliton.local', name: 'Salon Staff', role: 'staff' as const },
    {
      // A second member for salon 1, so parallel service is demonstrable: the ETA engine
      // must divide a queue across two people, not assume one chair at a time.
      id: ID.staff2,
      email: 'staff2@soliton.local',
      name: 'Priya (Stylist)',
      role: 'staff' as const,
    },
    {
      id: ID.newOwner,
      email: 'newowner@soliton.local',
      name: 'New Owner',
      role: 'owner' as const,
    },
    {
      id: ID.owner2,
      email: 'owner2@soliton.local',
      name: 'Priya Sharma',
      role: 'owner' as const,
    },
    {
      id: ID.owner3,
      email: 'owner3@soliton.local',
      name: 'Rahul Verma',
      role: 'owner' as const,
    },
    {
      id: ID.owner4,
      email: 'owner4@soliton.local',
      name: 'Anjali Patel',
      role: 'owner' as const,
    },
    {
      id: ID.owner5,
      email: 'owner5@soliton.local',
      name: 'Vikram Singh',
      role: 'owner' as const,
    },
    {
      id: ID.customer,
      email: 'customer@soliton.local',
      name: 'Test Customer',
      role: 'customer' as const,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: { passwordHash },
      create: { ...user, passwordHash },
    });
  }

  // === Salons ===
  interface SalonSeed {
    id: string;
    ownerId: string;
    name: string;
    city: string;
    address: string;
    status: 'active' | 'pending';
    coords: { lon: number; lat: number };
    ownerStaffId: string;
    queueId: string;
  }

  const salons: SalonSeed[] = [
    {
      id: ID.salon1,
      ownerId: ID.owner,
      name: 'Soliton Demo Salon',
      city: 'Raipur',
      address: 'MG Road, Raipur',
      status: 'active',
      coords: COORDS.mgRoad,
      ownerStaffId: ID.salon1OwnerStaff,
      queueId: ID.salon1Queue,
    },
    {
      id: ID.salon2,
      ownerId: ID.owner2,
      name: 'Looks Unisex Salon',
      city: 'Raipur',
      address: 'Pandri, Raipur',
      status: 'active',
      coords: COORDS.pandri,
      ownerStaffId: ID.salon2OwnerStaff,
      queueId: ID.salon2Queue,
    },
    {
      id: ID.salon3,
      ownerId: ID.owner3,
      name: 'Raipur Cuts',
      city: 'Raipur',
      address: 'Telibandha, Raipur',
      status: 'active',
      coords: COORDS.telibandha,
      ownerStaffId: ID.salon3OwnerStaff,
      queueId: ID.salon3Queue,
    },
    {
      id: ID.salon4,
      ownerId: ID.owner4,
      name: 'Glamour Studio',
      city: 'Raipur',
      address: 'Shankar Nagar, Raipur',
      status: 'active',
      coords: COORDS.shankarNagar,
      ownerStaffId: ID.salon4OwnerStaff,
      queueId: ID.salon4Queue,
    },
    {
      id: ID.salon5,
      ownerId: ID.owner5,
      name: 'Trim & Tone',
      city: 'Raipur',
      address: 'Devendra Nagar, Raipur',
      status: 'active',
      coords: COORDS.devendraNagar,
      ownerStaffId: ID.salon5OwnerStaff,
      queueId: ID.salon5Queue,
    },
  ];

  for (const salon of salons) {
    await prisma.salon.upsert({
      where: { id: salon.id },
      update: {},
      create: {
        id: salon.id,
        ownerId: salon.ownerId,
        name: salon.name,
        status: salon.status,
        city: salon.city,
        address: salon.address,
        queueStatus: 'closed',
      },
    });

    // Location. Prisma cannot write `geography`, so the point goes in through raw SQL.
    // PostGIS takes (X, Y) = (longitude, latitude) — the reverse of the conversational
    // "lat, lng" order. Without this every seeded salon has geom = NULL and discovery,
    // which filters on `geom IS NOT NULL`, returns nothing at all.
    await prisma.$executeRaw`
      UPDATE "salons"
      SET "geom" = ST_SetSRID(ST_MakePoint(${salon.coords.lon}, ${salon.coords.lat}), 4326)::geography
      WHERE "id" = ${salon.id}::uuid`;

    // INV-OWNER: owner must have an active SalonStaff(owner) row.
    await prisma.salonStaff.upsert({
      where: { id: salon.ownerStaffId },
      update: {},
      create: {
        id: salon.ownerStaffId,
        salonId: salon.id,
        userId: salon.ownerId,
        role: 'owner',
        active: true,
      },
    });

    // Queue row (foundation only — no queue behaviour in Phase 1).
    await prisma.queue.upsert({
      where: { id: salon.queueId },
      update: {},
      create: { id: salon.queueId, salonId: salon.id, status: 'closed' },
    });

  }

  // Salon 1 staff members. Both start on shift so the demo salon has real capacity:
  // with nobody on shift the ETA engine has no one to divide the queue between.
  for (const member of [
    { id: ID.salon1Staff, userId: ID.staff },
    { id: ID.salon1Staff2, userId: ID.staff2 },
  ]) {
    await prisma.salonStaff.upsert({
      where: { id: member.id },
      update: { onShift: true },
      create: {
        id: member.id,
        salonId: ID.salon1,
        userId: member.userId,
        role: 'staff',
        active: true,
        onShift: true,
      },
    });
  }

  // The owner works the floor too, so they count towards capacity.
  await prisma.salonStaff.update({
    where: { id: ID.salon1OwnerStaff },
    data: { onShift: true },
  });

  // === Services ===
  interface ServiceSeed {
    id: string;
    salonId: string;
    name: string;
    priceCents: number;
    estimatedMinutes: number;
    active?: boolean;
  }

  const services: ServiceSeed[] = [
    // Salon 1 — Soliton Demo Salon
    {
      id: ID.salon1SvcHaircut,
      salonId: ID.salon1,
      name: 'Haircut',
      priceCents: 20000,
      estimatedMinutes: 30,
    },
    {
      id: ID.salon1SvcBeard,
      salonId: ID.salon1,
      name: 'Beard Trim',
      priceCents: 10000,
      estimatedMinutes: 15,
    },
    {
      id: ID.salon1SvcColor,
      salonId: ID.salon1,
      name: 'Coloring',
      priceCents: 80000,
      estimatedMinutes: 60,
    },

    // Salon 2 — Looks Unisex Salon
    {
      id: ID.salon2SvcHaircut,
      salonId: ID.salon2,
      name: 'Haircut',
      priceCents: 25000,
      estimatedMinutes: 30,
    },
    {
      id: ID.salon2SvcFacial,
      salonId: ID.salon2,
      name: 'Facial',
      priceCents: 50000,
      estimatedMinutes: 45,
    },
    {
      id: ID.salon2SvcSpa,
      salonId: ID.salon2,
      name: 'Hair Spa',
      priceCents: 60000,
      estimatedMinutes: 50,
    },
    {
      id: ID.salon2SvcShave,
      salonId: ID.salon2,
      name: 'Clean Shave',
      priceCents: 8000,
      estimatedMinutes: 15,
    },

    // Salon 3 — Raipur Cuts
    {
      id: ID.salon3SvcHaircut,
      salonId: ID.salon3,
      name: 'Haircut',
      priceCents: 15000,
      estimatedMinutes: 25,
    },
    {
      id: ID.salon3SvcBeard,
      salonId: ID.salon3,
      name: 'Beard Trim',
      priceCents: 8000,
      estimatedMinutes: 10,
    },

    // Salon 4 — Glamour Studio
    {
      id: ID.salon4SvcBridal,
      salonId: ID.salon4,
      name: 'Bridal Makeup',
      priceCents: 500000,
      estimatedMinutes: 120,
    },
    {
      id: ID.salon4SvcMakeup,
      salonId: ID.salon4,
      name: 'Party Makeup',
      priceCents: 150000,
      estimatedMinutes: 60,
    },
    {
      id: ID.salon4SvcHairSpa,
      salonId: ID.salon4,
      name: 'Hair Spa',
      priceCents: 80000,
      estimatedMinutes: 50,
    },
    {
      id: ID.salon4SvcHaircut,
      salonId: ID.salon4,
      name: 'Haircut',
      priceCents: 30000,
      estimatedMinutes: 30,
    },

    // Salon 5 — Trim & Tone (one active, one inactive)
    {
      id: ID.salon5SvcHaircut,
      salonId: ID.salon5,
      name: 'Haircut',
      priceCents: 12000,
      estimatedMinutes: 20,
    },
    {
      id: ID.salon5SvcInactive,
      salonId: ID.salon5,
      name: 'Styling (coming soon)',
      priceCents: 30000,
      estimatedMinutes: 40,
      active: false,
    },
  ];

  for (const svc of services) {
    await prisma.service.upsert({
      where: { id: svc.id },
      update: {},
      create: { ...svc, active: svc.active ?? true },
    });
  }

  // === Chairs (Salon 1 only — others are optional for Phase 1) ===
  await prisma.chair.upsert({
    where: { id: ID.salon1Chair1 },
    update: {},
    create: { id: ID.salon1Chair1, salonId: ID.salon1, label: 'Chair 1' },
  });
  await prisma.chair.upsert({
    where: { id: ID.salon1Chair2 },
    update: {},
    create: { id: ID.salon1Chair2, salonId: ID.salon1, label: 'Chair 2' },
  });

  // === Staff capabilities (Salon 1) ===
  const capabilities: Array<{ salonStaffId: string; serviceId: string }> = [
    { salonStaffId: ID.salon1OwnerStaff, serviceId: ID.salon1SvcHaircut },
    { salonStaffId: ID.salon1OwnerStaff, serviceId: ID.salon1SvcBeard },
    { salonStaffId: ID.salon1OwnerStaff, serviceId: ID.salon1SvcColor },
    { salonStaffId: ID.salon1Staff, serviceId: ID.salon1SvcHaircut },
    { salonStaffId: ID.salon1Staff, serviceId: ID.salon1SvcBeard },
    // Priya is the only colourist, so a colouring request cannot be served by just anyone.
    { salonStaffId: ID.salon1Staff2, serviceId: ID.salon1SvcHaircut },
    { salonStaffId: ID.salon1Staff2, serviceId: ID.salon1SvcColor },
  ];
  for (const cap of capabilities) {
    await prisma.staffService.upsert({
      where: {
        salonStaffId_serviceId: { salonStaffId: cap.salonStaffId, serviceId: cap.serviceId },
      },
      update: {},
      create: { ...cap, salonId: ID.salon1 },
    });
  }

  // === Phase 5 IDs ===
  const P5_IDS = {
    appt1: '00000000-0000-4000-8500-000000000001',
    appt2: '00000000-0000-4000-8500-000000000002',
    review1: '00000000-0000-4000-8500-000000000010',
    review2: '00000000-0000-4000-8500-000000000011',
    complaint1: '00000000-0000-4000-8500-000000000020',
    payment1: '00000000-0000-4000-8500-000000000030',
  } as const;

  // Two completed appointments for the test customer at salon1
  const pastDate1 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
  const pastDate2 = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000); // 3 days ago

  for (const [apptId, svcId, scheduledAt] of [
    [P5_IDS.appt1, ID.salon1SvcHaircut, pastDate1],
    [P5_IDS.appt2, ID.salon1SvcBeard, pastDate2],
  ] as const) {
    await prisma.appointment.upsert({
      where: { id: apptId },
      update: {},
      create: {
        id: apptId,
        salonId: ID.salon1,
        customerId: ID.customer,
        serviceId: svcId,
        scheduledAt: scheduledAt as Date,
        durationMinutes: 30,
        status: 'completed',
      },
    });
  }

  // Two reviews for those appointments (published + under_review)
  await prisma.review.upsert({
    where: { id: P5_IDS.review1 },
    update: {},
    create: {
      id: P5_IDS.review1,
      salonId: ID.salon1,
      customerId: ID.customer,
      appointmentId: P5_IDS.appt1,
      rating: 5,
      comment: 'Great haircut! Very professional staff.',
      status: 'published',
    },
  });

  await prisma.review.upsert({
    where: { id: P5_IDS.review2 },
    update: {},
    create: {
      id: P5_IDS.review2,
      salonId: ID.salon1,
      customerId: ID.customer,
      appointmentId: P5_IDS.appt2,
      rating: 2,
      comment: 'Waiting time was too long.',
      status: 'under_review',
    },
  });

  // Update salon1 denormalized rating
  await prisma.salon.update({
    where: { id: ID.salon1 },
    data: { averageRating: 3.5, reviewCount: 2 },
  });

  // One open complaint about salon1 from the customer
  await prisma.complaint.upsert({
    where: { id: P5_IDS.complaint1 },
    update: {},
    create: {
      id: P5_IDS.complaint1,
      reporterId: ID.customer,
      salonId: ID.salon1,
      appointmentId: P5_IDS.appt2,
      category: 'wait_time',
      body: 'I had to wait over 45 minutes past my appointment time. No updates were given.',
      status: 'open',
    },
  });

  // One mock payment record (paid) for the first appointment
  await prisma.payment.upsert({
    where: { id: P5_IDS.payment1 },
    update: {},
    create: {
      id: P5_IDS.payment1,
      customerId: ID.customer,
      salonId: ID.salon1,
      appointmentId: P5_IDS.appt1,
      amountCents: 20000,
      currency: 'INR',
      status: 'paid',
      provider: 'mock',
      providerRef: 'mock_ref_001',
    },
  });

  // === Phase 6 historical data (for analytics) ===
  // Spread ~30 completed queue entries and appointments across the past 4 weeks
  // so that charts and health scores have meaningful data.
  const P6_IDS = {
    q: Array.from({ length: 30 }, (_, i) => `00000000-0000-4000-8600-${String(i + 1).padStart(12, '0')}`),
    a: Array.from({ length: 10 }, (_, i) => `00000000-0000-4000-8601-${String(i + 1).padStart(12, '0')}`),
    r: Array.from({ length: 5 }, (_, i) => `00000000-0000-4000-8602-${String(i + 1).padStart(12, '0')}`),
  } as const;

  // Queue entries spread over ~28 days with varying wait times
  const queueEntryData = [
    // serviceId, daysAgo, waitMinutes, state
    [ID.salon1SvcHaircut, 28, 12, 'completed'],
    [ID.salon1SvcBeard,   27, 8,  'completed'],
    [ID.salon1SvcHaircut, 26, 20, 'completed'],
    [ID.salon1SvcColor,   25, 35, 'completed'],
    [ID.salon1SvcHaircut, 24, 10, 'completed'],
    [ID.salon1SvcBeard,   23, 7,  'completed'],
    [ID.salon1SvcHaircut, 22, 15, 'completed'],
    [ID.salon1SvcHaircut, 21, 18, 'completed'],
    [ID.salon1SvcBeard,   20, 9,  'completed'],
    [ID.salon1SvcColor,   19, 40, 'completed'],
    [ID.salon1SvcHaircut, 18, 11, 'completed'],
    [ID.salon1SvcHaircut, 17, 13, 'completed'],
    [ID.salon1SvcBeard,   16, 6,  'completed'],
    [ID.salon1SvcHaircut, 15, 22, 'completed'],
    [ID.salon1SvcColor,   14, 30, 'completed'],
    [ID.salon1SvcHaircut, 13, 9,  'completed'],
    [ID.salon1SvcBeard,   12, 11, 'completed'],
    [ID.salon1SvcHaircut, 11, 16, 'completed'],
    [ID.salon1SvcHaircut, 10, 14, 'completed'],
    [ID.salon1SvcBeard,    9, 8,  'completed'],
    [ID.salon1SvcHaircut,  8, 19, 'completed'],
    [ID.salon1SvcColor,    7, 45, 'completed'],
    [ID.salon1SvcHaircut,  6, 10, 'completed'],
    [ID.salon1SvcBeard,    5, 7,  'completed'],
    [ID.salon1SvcHaircut,  4, 12, 'cancelled'],
    [ID.salon1SvcHaircut,  3, 0,  'no_show'],
    [ID.salon1SvcBeard,    2, 8,  'completed'],
    [ID.salon1SvcHaircut,  2, 15, 'completed'],
    [ID.salon1SvcColor,    1, 28, 'completed'],
    [ID.salon1SvcHaircut,  1, 11, 'completed'],
  ] as const;

  for (let i = 0; i < queueEntryData.length; i++) {
    const [serviceId, daysAgo, waitMinutes, state] = queueEntryData[i];
    const createdAt = new Date(Date.now() - (daysAgo as number) * 24 * 60 * 60 * 1000);
    const startedAt = state === 'completed'
      ? new Date(createdAt.getTime() + (waitMinutes as number) * 60 * 1000)
      : null;
    const completedAt = startedAt ? new Date(startedAt.getTime() + 25 * 60 * 1000) : null;

    await prisma.queueEntry.upsert({
      where: { id: P6_IDS.q[i] },
      update: {},
      create: {
        id: P6_IDS.q[i],
        salonId: ID.salon1,
        queueId: ID.salon1Queue,
        customerId: ID.customer,
        serviceId: serviceId as string,
        source: EntrySource.walkin,
        tokenNumber: 100 + i,
        sequenceNo: 1000 + i,
        state: state as EntryState,
        createdAt,
        ...(startedAt ? { startedAt } : {}),
        ...(completedAt ? { completedAt } : {}),
      },
    });
  }

  // Historical appointments for salon1
  const apptData = [
    [ID.salon1SvcHaircut, 25, 'completed'],
    [ID.salon1SvcBeard,   20, 'completed'],
    [ID.salon1SvcColor,   15, 'completed'],
    [ID.salon1SvcHaircut, 12, 'completed'],
    [ID.salon1SvcBeard,    9, 'completed'],
    [ID.salon1SvcHaircut,  6, 'completed'],
    [ID.salon1SvcColor,    4, 'no_show'],
    [ID.salon1SvcHaircut,  3, 'cancelled'],
    [ID.salon1SvcBeard,    2, 'completed'],
    [ID.salon1SvcHaircut,  1, 'completed'],
  ] as const;

  for (let i = 0; i < apptData.length; i++) {
    const [serviceId, daysAgo, status] = apptData[i];
    const scheduledAt = new Date(Date.now() - (daysAgo as number) * 24 * 60 * 60 * 1000);
    await prisma.appointment.upsert({
      where: { id: P6_IDS.a[i] },
      update: {},
      create: {
        id: P6_IDS.a[i],
        salonId: ID.salon1,
        customerId: ID.customer,
        serviceId: serviceId as string,
        scheduledAt,
        durationMinutes: 30,
        status: status as AppointmentStatus,
      },
    });
  }

  // Additional reviews to give a more realistic rating sample
  const reviewData = [
    [P6_IDS.a[0], 5, 'Always a pleasure. Best haircut in Raipur!'],
    [P6_IDS.a[1], 4, 'Quick and clean beard trim.'],
    [P6_IDS.a[2], 3, 'Good coloring but a bit rushed.'],
    [P6_IDS.a[3], 5, 'Very friendly staff.'],
    [P6_IDS.a[4], 4, 'Nice experience overall.'],
  ] as const;

  for (let i = 0; i < reviewData.length; i++) {
    const [appointmentId, rating, comment] = reviewData[i];
    await prisma.review.upsert({
      where: { id: P6_IDS.r[i] },
      update: {},
      create: {
        id: P6_IDS.r[i],
        salonId: ID.salon1,
        customerId: ID.customer,
        appointmentId: appointmentId as string,
        rating: rating as number,
        comment: comment as string,
        status: 'published',
      },
    });
  }

  // Update salon1 rating to reflect all reviews
  await prisma.salon.update({
    where: { id: ID.salon1 },
    data: { averageRating: 4.1, reviewCount: 7 },
  });

  // === Operating hours ===
  // Delete existing hours for all seeded salons, then create fresh.
  const salonIds = salons.map((s) => s.id);
  await prisma.operatingHours.deleteMany({ where: { salonId: { in: salonIds } } });

  // Salon 1 — Mon-Sat 09:00-20:00
  await prisma.operatingHours.createMany({
    data: [1, 2, 3, 4, 5, 6].map((weekday) => ({
      salonId: ID.salon1,
      weekday,
      openTime: '09:00',
      closeTime: '20:00',
    })),
  });

  // Salon 2 — All 7 days 10:00-21:00
  await prisma.operatingHours.createMany({
    data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      salonId: ID.salon2,
      weekday,
      openTime: '10:00',
      closeTime: '21:00',
    })),
  });

  // Salon 3 — Tue-Sun 08:00-19:00 (Monday closed)
  await prisma.operatingHours.createMany({
    data: [0, 2, 3, 4, 5, 6].map((weekday) => ({
      salonId: ID.salon3,
      weekday,
      openTime: '08:00',
      closeTime: '19:00',
    })),
  });

  // Salon 4 — Mon-Sat 10:00-20:00 (Sunday closed)
  await prisma.operatingHours.createMany({
    data: [1, 2, 3, 4, 5, 6].map((weekday) => ({
      salonId: ID.salon4,
      weekday,
      openTime: '10:00',
      closeTime: '20:00',
    })),
  });

  // Salon 5 — NO hours configured (openState will be 'unconfigured')

  console.log('Seed complete:');
  console.log('  Users: admin, owner, staff, newowner (no salon), owner2–5, customer');
  console.log('  Salons: 5 active salons in Raipur');
  console.log('  Services: 16 services (1 inactive) across 5 salons');
  console.log('  Hours: 4 salons with hours, 1 without (unconfigured)');
  console.log('  Phase 5: 2 appointments, 2 reviews, 1 complaint, 1 payment');
  console.log('  Phase 6: 30 queue entries, 10 appointments, 5 reviews (historical)');
  console.log('Dev password for all seeded accounts: ' + DEV_PASSWORD);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
