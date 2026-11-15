// Demo user directory (prototype DEMO_USERS). Prototype demonstration only: NOT production identity data.
import { TEAM } from '../roles/roles';
import type { RoleKey } from '../roles/roles';

/** [name, role, team, status?] — `status` is absent for active users. */
export type DemoUser = [name: string, role: RoleKey, team: string, status?: 'active' | 'inactive'];
export const demoUsers = (): DemoUser[] => [
  ['Andi Wijaya', 'rm', TEAM.id], ['Rizky Pratama', 'rm', TEAM.id], ['Maya Putri', 'rm', TEAM.id], ['Dewi Lestari', 'rm', TEAM.id],
  ['Yohanes Setiawan', 'sup', TEAM.id], ['Ratih Anggraeni', 'mkt', ''], ['Fikri Ramadhan', 'adm', ''],
];
export const USER_NAMES: readonly string[] = demoUsers().map((u) => u[0]);

/** Profile details of the demo users (position, NIK, branch) for the profile card (rule PC-01, owner decision 2026-10-25). DEMONSTRATION DATA ONLY: invented values, not identity data of anyone. */
export interface DemoProfile { position: string; nik: string; branch: string }
export const DEMO_PROFILE: Readonly<Record<string, DemoProfile>> = {
  'Andi Wijaya': { position: 'Senior Relationship Manager', nik: '3174011505900001', branch: 'Jakarta Selatan' },
  'Rizky Pratama': { position: 'Relationship Manager', nik: '3174021208920002', branch: 'Jakarta Selatan' },
  'Maya Putri': { position: 'Relationship Manager', nik: '3174032203940003', branch: 'Jakarta Selatan' },
  'Dewi Lestari': { position: 'Junior Relationship Manager', nik: '3174041011960004', branch: 'Jakarta Selatan' },
  'Yohanes Setiawan': { position: 'Branch Manager', nik: '3174050607850005', branch: 'Jakarta Selatan' },
  'Ratih Anggraeni': { position: 'Marketing Specialist', nik: '3171062509910006', branch: 'Jakarta Pusat' },
  'Fikri Ramadhan': { position: 'System Administrator', nik: '3171070304880007', branch: 'Jakarta Pusat' },
};

