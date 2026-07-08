import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

async function generateCustomerCode(): Promise<string> {
  const count = await db.customer.count();
  return `cs${String(count + 1).padStart(4, "0")}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body tidak valid" }, { status: 400 });
    }

    const { name, email, password, phone } = body as {
      name?: string; email?: string; password?: string; phone?: string;
    };

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Nama, email, dan password wajib diisi" }, { status: 400 });
    }

    const normalizedName = String(name).trim();
    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedPhone = phone ? String(phone).trim() : null;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json({ error: "Format email tidak valid" }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: "Password minimal 8 karakter" }, { status: 400 });
    }

    if (normalizedName.length < 2) {
      return NextResponse.json({ error: "Nama minimal 2 karakter" }, { status: 400 });
    }

    // Check duplicate email in both tables
    const [existingUser, existingCustomer] = await Promise.all([
      db.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
      db.customer.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
    ]);
    if (existingUser || existingCustomer) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const customerCode = await generateCustomerCode();

    const customer = await db.customer.create({
      data: {
        name: normalizedName,
        email: normalizedEmail,
        passwordHash,
        phone: normalizedPhone || null,
        customerCode,
      },
      select: {
        id: true,
        email: true,
        name: true,
        customerCode: true,
      },
    });

    return NextResponse.json(customer, { status: 201 });
  } catch (err) {
    console.error("[REGISTER_ERROR]", err);
    return NextResponse.json(
      { error: "Gagal mendaftarkan pengguna. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
