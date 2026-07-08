import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.toLowerCase();

        // 1. Check User table (admin/ops/finance)
        const user = await db.user.findUnique({ where: { email } });
        if (user) {
          if (user.status !== "ACTIVE") return null;
          const valid = await bcrypt.compare(credentials.password, user.passwordHash);
          if (!valid) return null;
          await db.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          });
          await auditLogSafe({
            userId: user.id, action: "USER.LOGIN", entity: "User", entityId: user.id,
          });
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            customerCode: user.customerCode,
            source: "user",
          } as any;
        }

        // 2. Check Customer table (public registration)
        const customer = await db.customer.findUnique({ where: { email } });
        if (customer) {
          const valid = await bcrypt.compare(credentials.password, customer.passwordHash);
          if (!valid) return null;
          await db.customer.update({
            where: { id: customer.id },
            data: { lastLoginAt: new Date() },
          });
          return {
            id: customer.id,
            email: customer.email,
            name: customer.name,
            role: "CUSTOMER",
            customerCode: customer.customerCode,
            source: "customer",
          } as any;
        }

        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
        token.customerCode = (user as any).customerCode;
        token.source = (user as any).source;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).customerCode = token.customerCode;
        (session.user as any).source = token.source;
      }
      return session;
    },
  },
};

export async function auditLogSafe(entry: {
  userId?: string; action: string; entity?: string; entityId?: string;
  metadata?: any; ipAddress?: string;
}) {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId, action: entry.action, entity: entry.entity,
        entityId: entry.entityId,
        metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
        ipAddress: entry.ipAddress,
      },
    });
  } catch { /* swallow */ }
}
