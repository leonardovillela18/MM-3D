export const store = {
  email: process.env.STORE_EMAIL,
  whatsapp: process.env.STORE_WHATSAPP_URL || "https://wa.me/5516992252408",
  instagram: process.env.STORE_INSTAGRAM_URL,
  privacy: process.env.STORE_PRIVACY_URL,
  returns: process.env.STORE_RETURNS_URL,
};

export function whatsappMessage(text: string) {
  const link = new URL("https://wa.me/5516992252408");
  link.searchParams.set("text", text);
  return link.toString();
}
