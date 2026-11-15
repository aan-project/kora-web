// The demo organisation (the identity source of the prototype stands in for Cashdoor): one branch, the Branch Manager over the four RMs and over Marketing. DEMONSTRATION DATA ONLY.
import type { OrgUser } from './model.ts';

const day = '2026-10-03T';
export const DEMO_ORG: readonly OrgUser[] = [
  { id: 'U-0005', name: 'Yohanes Setiawan', role: 'sup', unit: 'Jakarta Selatan', position: 'Branch Manager', status: 'active', lastLogin: day + '08:55:00' },
  { id: 'U-0001', name: 'Andi Wijaya', role: 'rm', managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Senior Relationship Manager', status: 'active', lastLogin: day + '08:41:00' },
  { id: 'U-0002', name: 'Rizky Pratama', role: 'rm', managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Relationship Manager', status: 'active', lastLogin: day + '08:12:00' },
  { id: 'U-0003', name: 'Maya Putri', role: 'rm', managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Relationship Manager', status: 'active', lastLogin: day + '09:03:00' },
  { id: 'U-0004', name: 'Dewi Lestari', role: 'rm', managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Junior Relationship Manager', status: 'active', lastLogin: day + '07:58:00' },
  { id: 'U-0006', name: 'Ratih Anggraeni', role: 'mkt', managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Marketing', status: 'active', lastLogin: day + '09:10:00' },
  { id: 'U-0007', name: 'Fikri Ramadhan', role: 'adm', unit: 'Head office', position: 'Administrator', status: 'active', lastLogin: day + '09:15:00' },
];
