// Seed script: creates initial superadmin/admin/finance/customer accounts,
// chart of accounts, fiscal periods, and demo shipments.
// Run with: bun run prisma/seed.ts

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { COA_SEED, computeCharges } from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // 1. Users
  const users = [
    { email: "superadmin@cargo.id", name: "Super Admin", role: "SUPERADMIN", phone: "+62811000001" },
    { email: "adminops@cargo.id", name: "Admin Operasional", role: "ADMIN_OPS", phone: "+62811000002" },
    { email: "finance@cargo.id", name: "Finance Manager", role: "FINANCE", phone: "+62811000003" },
    { email: "customer@cargo.id", name: "Customer Demo", role: "CUSTOMER", phone: "+62811000004" },
  ];
  const passwordHash = await bcrypt.hash("password123", 10);
  const userRecords = [];
  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash, status: "ACTIVE" },
    });
    userRecords.push(user);
    console.log(`  ✓ User: ${user.email} (${user.role})`);
  }
  const [superadmin, adminOps, finance, customer] = userRecords;

  // Set customerCode for CUSTOMER users
  let customerSeq = 1;
  for (const u of userRecords) {
    if (u.role === "CUSTOMER" && !u.customerCode) {
      const code = `cs${String(customerSeq++).padStart(4, "0")}`;
      await prisma.user.update({ where: { id: u.id }, data: { customerCode: code } });
      console.log(`  ✓ Customer code: ${code} for ${u.email}`);
    }
  }

  // 2. Chart of Accounts
  for (const a of COA_SEED) {
    await prisma.account.upsert({
      where: { code: a.code },
      update: {},
      create: {
        code: a.code,
        name: a.name,
        type: a.type,
        subtype: a.subtype ?? null,
        parentCode: a.parent ?? null,
        isActive: true,
        isSystem: true,
      },
    });
  }
  console.log(`  ✓ ${COA_SEED.length} accounts seeded (COA)`);

  // 3. Fiscal periods for current & last 3 months
  const now = new Date();
  for (let i = 0; i < 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const name = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    await prisma.fiscalPeriod.upsert({
      where: { name },
      update: {},
      create: { name, startDate: start, endDate: end, status: i === 0 ? "OPEN" : "CLOSED" },
    });
  }
  console.log(`  ✓ Fiscal periods seeded`);

  // 4. Sample shipments across various statuses
  const cities = ["Jakarta", "Surabaya", "Bandung", "Medan", "Semarang", "Makassar", "Denpasar", "Yogyakarta"];
  const services = ["REGULAR", "EXPRESS", "NEXT_DAY", "FREIGHT"];
  const statuses = ["CREATED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERED", "DELIVERED", "FAILED"];
  const cargoTypes = ["GENERAL", "FRAGILE", "PERISHABLE", "DANGEROUS", "HIGH_VALUE"];

  const existing = await prisma.shipment.count();
  if (existing === 0) {
    for (let i = 0; i < 24; i++) {
      const originCity = cities[i % cities.length];
      let destinationCity = cities[(i + 3) % cities.length];
      if (destinationCity === originCity) destinationCity = cities[(i + 5) % cities.length];
      const serviceType = services[i % services.length];
      const status = statuses[i % statuses.length];
      const weightKg = Math.round((1 + Math.random() * 50) * 10) / 10;
      const declaredValue = Math.round(100000 + Math.random() * 5000000);
      const cargoType = cargoTypes[i % cargoTypes.length];
      const charges = computeCharges({
        weight: weightKg,
        serviceType,
        declaredValue,
        originCity,
        destinationCity,
      });
      const createdAt = new Date(now.getTime() - (i * 86400000 * 2));
      // Make unique AWB
      const awbFinal = `NGR-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}${String(createdAt.getDate()).padStart(2, "0")}-${String(1000 + i)}`;
      const paymentStatus = status === "DELIVERED" ? (i % 3 === 0 ? "PAID" : "COD") : (i % 4 === 0 ? "PAID" : "UNPAID");
      const shipment = await prisma.shipment.create({
        data: {
          awbNumber: awbFinal,
          status,
          serviceType,
          originCity,
          originAddress: `Jl. Contoh No.${i + 1}, ${originCity}`,
          destinationCity,
          destinationAddress: `Jl. Penerima No.${i + 100}, ${destinationCity}`,
          shipperName: `PT Pengirim Jaya ${i + 1}`,
          shipperPhone: `+6281100${String(i).padStart(4, "0")}`,
          shipperEmail: `shipper${i + 1}@cargo.id`,
          consigneeName: `CV Penerima Makmur ${i + 1}`,
          consigneePhone: `+6281200${String(i).padStart(4, "0")}`,
          consigneeEmail: `consignee${i + 1}@cargo.id`,
          weightKg,
          lengthCm: 30 + (i % 5) * 5,
          widthCm: 20 + (i % 4) * 5,
          heightCm: 15 + (i % 3) * 5,
          volumetricWeightKg: Math.round(((30 + (i % 5) * 5) * (20 + (i % 4) * 5) * (15 + (i % 3) * 5)) / 6000 * 100) / 100,
          cargoType,
          specialHandling: cargoType !== "GENERAL" ? JSON.stringify([cargoType]) : null,
          declaredValue,
          baseCharge: charges.baseCharge,
          surcharge: charges.surcharge,
          tax: charges.tax,
          totalCharge: charges.totalCharge,
          paymentStatus,
          notes: i % 5 === 0 ? "Mohon hati-hati dalam penanganan" : null,
          estimatedDelivery: new Date(createdAt.getTime() + 86400000 * 3),
          pickedUpAt: ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status) ? new Date(createdAt.getTime() + 3600000) : null,
          deliveredAt: status === "DELIVERED" ? new Date(createdAt.getTime() + 86400000 * 2) : null,
          createdById: i % 2 === 0 ? adminOps.id : customer.id,
          createdAt,
        },
      });

      // Create events
      const eventStatuses = ["CREATED"];
      if (["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status)) eventStatuses.push("PICKED_UP");
      if (["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status)) eventStatuses.push("IN_TRANSIT");
      if (["OUT_FOR_DELIVERY", "DELIVERED", "FAILED"].includes(status)) eventStatuses.push("OUT_FOR_DELIVERY");
      if (status === "DELIVERED") eventStatuses.push("DELIVERED");
      if (status === "FAILED") eventStatuses.push("FAILED");

      for (let j = 0; j < eventStatuses.length; j++) {
        await prisma.shipmentEvent.create({
          data: {
            shipmentId: shipment.id,
            status: eventStatuses[j],
            location: j === 0 ? originCity : j === eventStatuses.length - 1 ? destinationCity : "Transit Hub",
            description:
              eventStatuses[j] === "CREATED" ? "Paket diterima di gudang asal" :
              eventStatuses[j] === "PICKED_UP" ? "Paket diambil oleh kurir" :
              eventStatuses[j] === "IN_TRANSIT" ? "Paket dalam perjalanan ke kota tujuan" :
              eventStatuses[j] === "OUT_FOR_DELIVERY" ? "Paket keluar untuk diantar" :
              eventStatuses[j] === "DELIVERED" ? "Paket diterima oleh penerima" :
              "Pengiriman gagal, alamat tidak ditemukan",
            timestamp: new Date(createdAt.getTime() + j * 3600000 * 6),
            createdByd: adminOps.id,
          },
        });
      }

      // Create shipment legs (origin -> transit hub -> destination)
      await prisma.shipmentLeg.createMany({
        data: [
          {
            shipmentId: shipment.id,
            sequence: 1,
            originCity,
            destinationCity: "Jakarta Hub",
            carrier: serviceType === "FREIGHT" ? "Truck" : "Van",
            estimatedArrival: new Date(createdAt.getTime() + 3600000 * 12),
            actualArrival: ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status) ? new Date(createdAt.getTime() + 3600000 * 12) : null,
            status: ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status) ? "ARRIVED" : "PENDING",
          },
          {
            shipmentId: shipment.id,
            sequence: 2,
            originCity: "Jakarta Hub",
            destinationCity,
            carrier: serviceType === "FREIGHT" ? "Truck" : "Van",
            estimatedArrival: new Date(createdAt.getTime() + 86400000 * 2),
            actualArrival: status === "DELIVERED" ? new Date(createdAt.getTime() + 86400000 * 2) : null,
            status: status === "DELIVERED" ? "ARRIVED" : "IN_TRANSIT",
          },
        ],
      });

      // Auto-post revenue for delivered shipments (use finance user)
      if (status === "DELIVERED") {
        const revenueCode = serviceType === "EXPRESS" ? "4200" : serviceType === "FREIGHT" ? "4300" : "4100";
        const debitAccount = paymentStatus === "PAID" ? "1110" : "1210";
        const ym = `${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}`;
        const entryCount = await prisma.journalEntry.count({ where: { entryNumber: { startsWith: `JE-${ym}-` } } });
        const entryNumber = `JE-${ym}-${String(entryCount + 1).padStart(4, "0")}`;
        const period = await prisma.fiscalPeriod.findFirst({ where: { name: ym } });
        await prisma.journalEntry.create({
          data: {
            entryNumber,
            date: createdAt,
            description: `Revenue for shipment ${shipment.awbNumber}`,
            source: "SHIPMENT",
            sourceRef: shipment.awbNumber,
            shipmentRef: shipment.awbNumber,
            fiscalPeriodId: period?.id,
            status: "POSTED",
            postedAt: createdAt,
            postedById: finance.id,
            createdById: finance.id,
            lines: {
              create: [
                { accountId: (await prisma.account.findUnique({ where: { code: debitAccount } }))!.id, debit: charges.totalCharge },
                { accountId: (await prisma.account.findUnique({ where: { code: revenueCode } }))!.id, credit: charges.baseCharge },
                { accountId: (await prisma.account.findUnique({ where: { code: "4400" } }))!.id, credit: charges.surcharge },
                { accountId: (await prisma.account.findUnique({ where: { code: "2210" } }))!.id, credit: charges.tax },
              ],
            },
          },
        });
      }
    }
    console.log(`  ✓ 24 sample shipments seeded (with events, legs, and revenue journals)`);
  } else {
    console.log(`  ⚠ Shipments already exist, skipping shipment seed`);
  }

  // 5. Sample operating expenses for last 3 months (to populate P&L)
  const expenseAccounts = [
    { code: "5100", name: "Biaya Carrier", amount: 25000000 },
    { code: "5200", name: "Bahan Bakar Kendaraan", amount: 8500000 },
    { code: "5300", name: "Gaji & Tunjangan", amount: 45000000 },
    { code: "5400", name: "Sewa Gudang", amount: 18000000 },
    { code: "7100", name: "Utilitas", amount: 3200000 },
  ];
  for (let m = 0; m < 3; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 15);
    for (const e of expenseAccounts) {
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
      const entryCount = await prisma.journalEntry.count({ where: { entryNumber: { startsWith: `JE-${ym}-` } } });
      const entryNumber = `JE-${ym}-${String(entryCount + 1).padStart(4, "0")}`;
      const period = await prisma.fiscalPeriod.findFirst({ where: { name: ym } });
      await prisma.journalEntry.create({
        data: {
          entryNumber,
          date: d,
          description: `${e.name} - ${ym}`,
          source: "SYSTEM",
          fiscalPeriodId: period?.id,
          status: "POSTED",
          postedAt: d,
          postedById: finance.id,
          createdById: finance.id,
          lines: {
            create: [
              { accountId: (await prisma.account.findUnique({ where: { code: e.code } }))!.id, debit: e.amount },
              { accountId: (await prisma.account.findUnique({ where: { code: "1110" } }))!.id, credit: e.amount },
            ],
          },
        },
      });
    }
  }
  console.log(`  ✓ Operating expenses for 3 months seeded`);

  // 6. Sample webhook endpoint
  const webhookCount = await prisma.webhookEndpoint.count();
  if (webhookCount === 0) {
    await prisma.webhookEndpoint.create({
      data: {
        name: "External CRM Integration",
        url: "https://httpbin.org/post",
        description: "Receive shipment status updates",
        secret: "whsec_demo_secret_2025",
        events: JSON.stringify(["shipment.created", "shipment.delivered", "shipment.failed"]),
        isActive: true,
        createdById: superadmin.id,
      },
    });
    console.log(`  ✓ Sample webhook endpoint seeded`);
  }

  // 7. Sample API key (hashed)
  const apiKeyCount = await prisma.apiKey.count();
  if (apiKeyCount === 0) {
    const rawKey = "ngri_live_" + Math.random().toString(36).slice(2, 14) + Math.random().toString(36).slice(2, 14);
    const keyHash = await bcrypt.hash(rawKey, 10);
    await prisma.apiKey.create({
      data: {
        name: "Production API Key",
        keyPrefix: rawKey.substring(0, 12),
        keyHash,
        scopes: JSON.stringify(["shipments:read", "shipments:write", "tracking:read"]),
        rateLimitPerMin: 60,
        isActive: true,
        createdById: superadmin.id,
      },
    });
    console.log(`  ✓ Sample API key seeded (raw: ${rawKey})`);
  }

  console.log("\n✅ Seeding complete!");
  console.log("\n📋 Demo credentials:");
  console.log("   superadmin@cargo.id / password123  (Superadmin)");
  console.log("   adminops@cargo.id / password123    (Admin Operasional)");
  console.log("   finance@cargo.id / password123     (Finance)");
  console.log("   customer@cargo.id / password123    (Customer)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
