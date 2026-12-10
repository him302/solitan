import { PrismaEntryAccess } from './room-authorizer';
import type { PrismaService } from '../prisma/prisma.service';

type Row = { customerId: string; salonId: string } | null;

function access(queueEntry: Row, appointment: Row, staffMember = false): PrismaEntryAccess {
  const prisma = {
    queueEntry: { findUnique: jest.fn().mockResolvedValue(queueEntry) },
    appointment: { findUnique: jest.fn().mockResolvedValue(appointment) },
    salonStaff: { findFirst: jest.fn().mockResolvedValue(staffMember ? { id: 's1' } : null) },
  };
  return new PrismaEntryAccess(prisma as unknown as PrismaService);
}

const customer = { id: 'cust-1', role: 'customer' } as const;
const otherCustomer = { id: 'cust-2', role: 'customer' } as const;
const staff = { id: 'staff-1', role: 'staff' } as const;

describe('PrismaEntryAccess', () => {
  const row = { customerId: 'cust-1', salonId: 'salon-1' };

  it("lets a customer into their own queue entry's room", async () => {
    await expect(access(row, null).canAccess(customer, 'e1')).resolves.toBe(true);
    await expect(access(row, null).canAccess(otherCustomer, 'e1')).resolves.toBe(false);
  });

  it("lets a customer into their own appointment's room (appointment events share entry rooms)", async () => {
    await expect(access(null, row).canAccess(customer, 'a1')).resolves.toBe(true);
    await expect(access(null, row).canAccess(otherCustomer, 'a1')).resolves.toBe(false);
  });

  it('admits salon staff only when they are active members of that salon', async () => {
    await expect(access(null, row, true).canAccess(staff, 'a1')).resolves.toBe(true);
    await expect(access(null, row, false).canAccess(staff, 'a1')).resolves.toBe(false);
  });

  it('denies unknown ids', async () => {
    await expect(access(null, null).canAccess(customer, 'nope')).resolves.toBe(false);
  });
});
