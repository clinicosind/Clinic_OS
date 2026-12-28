import {
  isClerkPublishableKeyValid,
  isClerkSecretKeyValid,
} from "@/src/lib/clerk-config";
import { isSupabaseConfigured } from "@/src/lib/supabase";

export async function GET() {
  const clerkReady =
    isClerkPublishableKeyValid(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    isClerkSecretKeyValid(process.env.CLERK_SECRET_KEY);

  return Response.json({
    name: "saarthi-clinic-os",
    status: "healthy",
    mode: process.env.APP_ENV ?? "local",
    auth: clerkReady ? "clerk" : "not set up",
    database: isSupabaseConfigured ? "supabase" : "not set up",
    adapters: {
      calendar: process.env.GOOGLE_SHARED_CALENDAR_ID ? "configured" : "not set up",
      messaging: process.env.META_WHATSAPP_PHONE_NUMBER_ID ? "configured" : "not set up",
      sms: process.env.MSG91_AUTH_KEY || process.env.TWILIO_ACCOUNT_SID ? "configured" : "not set up",
      telephony: process.env.EXOTEL_ACCOUNT_SID ? "configured" : "not set up",
      video: process.env.DAILY_API_KEY ? "configured" : "not set up",
    },
  });
}
