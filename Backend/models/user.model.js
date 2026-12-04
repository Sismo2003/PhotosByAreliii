import prisma from '../config/db.js';

// What Settings → Users needs of an admin. Never the password hash.
const ADMIN_SELECT = {
  id: true,
  email: true,
  username: true,
  name: true,
  phone: true,
  phoneE164: true,
  invitedAt: true,
  passwordChangedAt: true,
  lastLoginAt: true,
  lastSeenAt: true,
  deletedAt: true,
  createdAt: true,
};

class UserModel {
  static async transaction(fn) {
    return prisma.$transaction(fn);
  }

  static async findByEmail(email) {
    return prisma.user.findUnique({ where: { email } });
  }

  static async findById(id) {
    return prisma.user.findUnique({ where: { id }, include: { client: true } });
  }

  // Login by email, or by phone (E.164): Areli's lives on User, a client's on Client.
  static async findByLoginEmail(email) {
    return prisma.user.findUnique({ where: { email }, include: { client: true } });
  }

  static async findByUsername(username) {
    return prisma.user.findUnique({ where: { username }, include: { client: true } });
  }

  /** `id` = { kind: 'email' | 'phone' | 'username', value } from utils/username.js parseIdentifier. */
  static async findByIdentifier(id) {
    if (!id) return null;
    if (id.kind === 'email') return UserModel.findByLoginEmail(id.value);
    if (id.kind === 'phone') return UserModel.findByLoginPhone(id.value);
    return UserModel.findByUsername(id.value);
  }

  static async findByLoginPhone(phoneE164) {
    return prisma.user.findFirst({
      where: { OR: [{ phoneE164 }, { client: { phoneE164 } }] },
      include: { client: true },
    });
  }

  static async touchLastLogin(id, at) {
    return prisma.user.update({ where: { id }, data: { lastLoginAt: at } });
  }

  static async create({ email, passwordHash, name, role = 'CLIENT', mustChangePassword = false }) {
    return prisma.user.create({
      data: { email, passwordHash, name, role, mustChangePassword },
    });
  }

  static async listClients() {
    return prisma.user.findMany({
      where: { role: 'CLIENT' },
      select: { id: true, email: true, name: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Just what the session check needs, on every authenticated request.
  static async findSession(id) {
    return prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, passwordChangedAt: true, deletedAt: true, client: { select: { deletedAt: true } } },
    });
  }

  // ─── Admins (Settings → Users) ─────────────────────────────────────

  /** Every admin, deactivated ones included, with what the Users table shows. */
  static async listAdmins() {
    return prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: ADMIN_SELECT,
      orderBy: [{ deletedAt: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
  }

  static async findAdmin(id) {
    return prisma.user.findFirst({ where: { id, role: 'ADMIN' }, select: ADMIN_SELECT });
  }

  static async countActiveAdmins() {
    return prisma.user.count({ where: { role: 'ADMIN', deletedAt: null } });
  }

  /** Who already uses this email / phone / username (any role), other than `exceptId`. */
  static async findConflicts({ email, phoneE164, username }, exceptId = null) {
    const or = [email && { email }, phoneE164 && { phoneE164 }, username && { username }].filter(Boolean);
    const clientOr = [email && { email }, phoneE164 && { phoneE164 }].filter(Boolean);
    const [users, clients] = await Promise.all([
      or.length
        ? prisma.user.findMany({ where: { OR: or, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { email: true, phoneE164: true, username: true } })
        : [],
      // A client's phone is a sign-in identifier too (UserModel.findByLoginPhone).
      clientOr.length ? prisma.client.findMany({ where: { OR: clientOr, deletedAt: null }, select: { email: true, phoneE164: true } }) : [],
    ]);
    return [...users, ...clients];
  }

  /** `tx` = transaction client. The password can't be used: the invite link sets the real one. */
  static async createAdmin(tx, { email, name, phone, phoneE164, username, passwordHash, invitedAt }) {
    return tx.user.create({
      data: { email, name, phone, phoneE164, username, passwordHash, invitedAt, role: 'ADMIN', mustChangePassword: false },
      select: ADMIN_SELECT,
    });
  }

  static async updateAdmin(tx, id, data) {
    return tx.user.update({ where: { id }, data, select: ADMIN_SELECT });
  }

  /** Soft delete (at = Date) or restore (at = null). */
  static async setDeleted(tx, id, at) {
    return tx.user.update({ where: { id }, data: { deletedAt: at }, select: ADMIN_SELECT });
  }

  static async touchLastSeen(id, at) {
    return prisma.user.updateMany({ where: { id }, data: { lastSeenAt: at } });
  }

  // Changing the password ends every older session: `at` is the cut-off requireAuth compares
  // each token's issue time against. Rounded down to the second (JWT `iat` has no millis) so the
  // session re-issued right after the change is not rejected by its own cut-off.
  // First password (the account still has the temporary one): only succeeds while
  // `mustChangePassword` is true, in the same statement, so two requests racing can't both set it.
  // Returns false when it was already chosen.
  static async setFirstPassword(id, passwordHash, at) {
    const { count } = await prisma.user.updateMany({
      where: { id, mustChangePassword: true },
      data: { passwordHash, mustChangePassword: false, passwordChangedAt: at },
    });
    return count === 1;
  }

  static async setPassword(id, passwordHash, at) {
    return prisma.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: false, passwordChangedAt: at },
    });
  }
}

export default UserModel;
