// Home-screen app file for Flockr: opens straight on this person's profile. Holds no data, it only echoes the link.
// Paths are relative so they always match the address the page was opened on (www or not); otherwise phones ignore start_url.
Deno.serve((req) => {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(t)) return new Response("not found", { status: 404 });
  const icon = (f: string, s: number, purpose: string) => ({ src: `/${f}.png`, sizes: `${s}x${s}`, type: "image/png", purpose });
  return new Response(JSON.stringify({
    name: "Flockr", short_name: "Flockr", id: "/flockr", start_url: `/flockr?me=${t}`, scope: "/flockr",
    display: "standalone", background_color: "#060606", theme_color: "#060606",
    icons: [icon("flockr-192", 192, "any"), icon("flockr-512", 512, "any"), icon("flockr-mask-512", 512, "maskable")],
  }), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } });
});
