import {
  siAirtable,
  siAppstore,
  siAsana,
  siBehance,
  siBitbucket,
  siCalendly,
  siClickup,
  siCloudflare,
  siConfluence,
  siDiscord,
  siDribbble,
  siDropbox,
  siFigma,
  siFirebase,
  siFramer,
  siGithub,
  siGitlab,
  siGoogleanalytics,
  siGooglecalendar,
  siGooglecloud,
  siGoogledocs,
  siGoogledrive,
  siGoogleforms,
  siGooglemaps,
  siGooglemeet,
  siGoogleplay,
  siGooglesheets,
  siGoogleslides,
  siHostinger,
  siInstagram,
  siJira,
  siLinear,
  siLoom,
  siMiro,
  siNetlify,
  siNotion,
  siPinterest,
  siPostman,
  siSentry,
  siShopify,
  siStripe,
  siSupabase,
  siTelegram,
  siTiktok,
  siTrello,
  siTypeform,
  siVercel,
  siWebflow,
  siWhatsapp,
  siWordpress,
  siX,
  siXendit,
  siYoutube,
  siZoom,
} from "simple-icons";

type Icon = { title: string; hex: string; path: string };
export type LinkProvider = { name: string; icon: Icon | null };

/** First match wins, so put specific rules (Google Docs) before general ones (Google Drive). */
const RULES: [(host: string, path: string) => boolean, Icon][] = [
  [(h, p) => h === "docs.google.com" && p.startsWith("/document"), siGoogledocs],
  [(h, p) => h === "docs.google.com" && p.startsWith("/spreadsheets"), siGooglesheets],
  [(h, p) => h === "docs.google.com" && p.startsWith("/presentation"), siGoogleslides],
  [(h, p) => (h === "docs.google.com" && p.startsWith("/forms")) || h === "forms.gle", siGoogleforms],
  [(h) => h === "drive.google.com" || h === "docs.google.com", siGoogledrive],
  [(h) => h === "calendar.google.com", siGooglecalendar],
  [(h) => h === "meet.google.com", siGooglemeet],
  [(h, p) => h === "maps.app.goo.gl" || (h.startsWith("google.") && p.startsWith("/maps")) || h === "maps.google.com", siGooglemaps],
  [(h) => h === "analytics.google.com", siGoogleanalytics],
  [(h) => h === "console.cloud.google.com", siGooglecloud],
  [(h) => h === "play.google.com", siGoogleplay],
  [(h) => h === "apps.apple.com" || h === "appstoreconnect.apple.com" || h === "testflight.apple.com", siAppstore],
  [(h) => h.endsWith("figma.com"), siFigma],
  [(h) => h === "github.com" || h.endsWith(".github.com") || h.endsWith("github.io"), siGithub],
  [(h) => h.endsWith("gitlab.com"), siGitlab],
  [(h) => h.endsWith("bitbucket.org"), siBitbucket],
  [(h) => h.endsWith("notion.so") || h.endsWith("notion.site"), siNotion],
  [(h) => h.endsWith("vercel.com") || h.endsWith("vercel.app"), siVercel],
  [(h) => h.endsWith("supabase.com") || h.endsWith("supabase.co"), siSupabase],
  [(h) => h.endsWith("firebase.google.com") || h.endsWith("firebaseapp.com"), siFirebase],
  [(h) => h.endsWith("netlify.com") || h.endsWith("netlify.app"), siNetlify],
  [(h) => h.endsWith("cloudflare.com"), siCloudflare],
  [(h) => h.endsWith("hostinger.com") || h.endsWith("hostinger.co.id"), siHostinger],
  [(h) => h.endsWith("loom.com"), siLoom],
  [(h) => h.endsWith("youtube.com") || h === "youtu.be", siYoutube],
  [(h) => h.endsWith("miro.com"), siMiro],
  [(h) => h.endsWith("dropbox.com"), siDropbox],
  [(h) => h.endsWith("trello.com"), siTrello],
  [(h, p) => h.endsWith("atlassian.net") && p.startsWith("/wiki"), siConfluence],
  [(h) => h.endsWith("atlassian.net") || h.endsWith("jira.com"), siJira],
  [(h) => h.endsWith("linear.app"), siLinear],
  [(h) => h.endsWith("airtable.com"), siAirtable],
  [(h) => h.endsWith("clickup.com"), siClickup],
  [(h) => h.endsWith("asana.com"), siAsana],
  [(h) => h.endsWith("zoom.us"), siZoom],
  [(h) => h === "wa.me" || h.endsWith("whatsapp.com"), siWhatsapp],
  [(h) => h.endsWith("t.me") || h.endsWith("telegram.org"), siTelegram],
  [(h) => h.endsWith("discord.com") || h.endsWith("discord.gg"), siDiscord],
  [(h) => h.endsWith("instagram.com"), siInstagram],
  [(h) => h.endsWith("tiktok.com"), siTiktok],
  [(h) => h === "x.com" || h.endsWith("twitter.com"), siX],
  [(h) => h.endsWith("pinterest.com"), siPinterest],
  [(h) => h.endsWith("behance.net"), siBehance],
  [(h) => h.endsWith("dribbble.com"), siDribbble],
  [(h) => h.endsWith("framer.com") || h.endsWith("framer.website"), siFramer],
  [(h) => h.endsWith("webflow.com") || h.endsWith("webflow.io"), siWebflow],
  [(h) => h.endsWith("wordpress.com"), siWordpress],
  [(h) => h.endsWith("myshopify.com") || h.endsWith("shopify.com"), siShopify],
  [(h) => h.endsWith("calendly.com"), siCalendly],
  [(h) => h.endsWith("typeform.com"), siTypeform],
  [(h) => h.endsWith("postman.com") || h.endsWith("postman.co"), siPostman],
  [(h) => h.endsWith("sentry.io"), siSentry],
  [(h) => h.endsWith("stripe.com"), siStripe],
  [(h) => h.endsWith("xendit.co"), siXendit],
];

/** Friendly names for providers without a logo in the icon set. */
const NAMES: [(host: string) => boolean, string][] = [
  [(h) => h.endsWith("slack.com"), "Slack"],
  [(h) => h.endsWith("canva.com"), "Canva"],
  [(h) => h.endsWith("linkedin.com"), "LinkedIn"],
  [(h) => h.endsWith("sharepoint.com") || h.endsWith("onedrive.live.com") || h === "1drv.ms", "Microsoft 365"],
  [(h) => h.endsWith("midtrans.com"), "Midtrans"],
];

export function linkProvider(url: string): LinkProvider {
  let host = "";
  let path = "";
  try {
    const u = new URL(url);
    host = u.hostname.toLowerCase().replace(/^www\./, "");
    path = u.pathname;
  } catch {
    return { name: "Link", icon: null };
  }
  for (const [test, icon] of RULES) if (test(host, path)) return { name: icon.title, icon };
  for (const [test, name] of NAMES) if (test(host)) return { name, icon: null };
  return { name: host || "Link", icon: null };
}
