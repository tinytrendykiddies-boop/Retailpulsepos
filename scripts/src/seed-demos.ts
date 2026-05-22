import { db, usersTable, storesTable } from "@workspace/db";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

const DEMO_PASSWORD = "Demo1234!";

const DEMOS = [
  {
    businessType: "supermarket",
    storeName: "Demo Supermarket Store",
    email: "demo@supermarket.retailpulse.ng",
    ownerName: "Demo Owner",
  },
  {
    businessType: "fashion",
    storeName: "Demo Fashion Boutique",
    email: "demo@fashion.retailpulse.ng",
    ownerName: "Demo Owner",
  },
  {
    businessType: "ready_to_wear",
    storeName: "Demo RTW Store",
    email: "demo@readytowear.retailpulse.ng",
    ownerName: "Demo Owner",
  },
  {
    businessType: "food",
    storeName: "Demo Restaurant",
    email: "demo@food.retailpulse.ng",
    ownerName: "Demo Owner",
  },
  {
    businessType: "salon",
    storeName: "Demo Salon & Beauty",
    email: "demo@salon.retailpulse.ng",
    ownerName: "Demo Owner",
  },
];

async function seedDemos() {
  console.log("🌱 Seeding demo accounts...\n");

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const trialEndsAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  for (const demo of DEMOS) {
    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, demo.email));

    if (existing.length > 0) {
      console.log(`⏭  Already exists: ${demo.email}`);
      continue;
    }

    const [store] = await db
      .insert(storesTable)
      .values({
        name: demo.storeName,
        email: demo.email,
        plan: "trial",
        subscriptionStatus: "trial",
        trialEndsAt,
        isActive: true,
      })
      .returning();

    await db.insert(usersTable).values({
      storeId: store.id,
      name: demo.ownerName,
      email: demo.email,
      passwordHash,
      role: "admin",
      businessType: demo.businessType,
      isActive: true,
    });

    console.log(`✅  Created: ${demo.email}  (${demo.businessType})`);
  }

  console.log(`\n✨  Done! All demo accounts use password: ${DEMO_PASSWORD}`);
  process.exit(0);
}

seedDemos().catch((err) => {
  console.error("❌  Seed failed:", err);
  process.exit(1);
});
