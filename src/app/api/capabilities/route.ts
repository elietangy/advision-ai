import { NextResponse } from "next/server";
import { getProviderCapabilities } from "@/lib/config";
import { CREDIT_COSTS, PLANS } from "@/lib/plans";

export async function GET() {
  return NextResponse.json({
    capabilities: getProviderCapabilities(),
    plans: Object.values(PLANS),
    creditCosts: CREDIT_COSTS,
  });
}
