/**
 * Key contacts for a portfolio company.
 *
 * Mock-but-plausible: deterministic names + Tunisian-format phone numbers
 * + email domains derived from the company name. The promoter name comes
 * straight from `detail.raw["Promoteur"]` when available. The IM is always
 * the same — Mehdi Slimane — to match the rest of the app's narrative.
 */
import { useMemo } from "react";
import { Mail, Phone, Users } from "lucide-react";
import type { CompanyDetail } from "@/lib/api";

type Contact = {
  role: string;
  name: string;
  email: string;
  phone: string;
};

const FIRST_NAMES_M = [
  "Mehdi", "Karim", "Anis", "Walid", "Sami", "Hatem", "Mohamed", "Nizar", "Hassan", "Foued",
];
const FIRST_NAMES_F = [
  "Sonia", "Asma", "Yasmine", "Leila", "Rim", "Nadia", "Inès", "Salma", "Houda", "Sarra",
];
const LAST_NAMES = [
  "Ben Ali", "Trabelsi", "Bouzid", "Mejri", "Cherif", "Ben Salah", "Khelil",
  "Slimane", "Hammami", "Bouzouita", "Belhadj", "Ben Romdhane",
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function slugForEmail(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16) || "societe";
}

function pickFromList<T>(list: T[], seed: number): T {
  return list[seed % list.length];
}

function tunisianPhone(seed: number): string {
  // Tunisian mobile prefixes: 20-29, 5x, 9x. Stick to 2x for consistency.
  const prefix = 20 + (seed % 10);
  const a = (Math.floor(seed / 10) % 1000).toString().padStart(3, "0");
  const b = (Math.floor(seed / 10000) % 1000).toString().padStart(3, "0");
  return `+216 ${prefix} ${a} ${b}`;
}

function buildContacts(
  companyName: string,
  detail: CompanyDetail | null,
): Contact[] {
  const seed = hashStr(companyName);
  const r = (n: number) => seed * (n + 7);
  const slug = slugForEmail(companyName);
  const promoter = (detail?.raw?.["Promoteur"] as string | undefined) || "";

  const ceo = promoter && promoter.trim().length > 2
    ? promoter.trim()
    : `${pickFromList(FIRST_NAMES_M, r(1))} ${pickFromList(LAST_NAMES, r(2))}`;

  const cfo = `${pickFromList(seed % 2 === 0 ? FIRST_NAMES_F : FIRST_NAMES_M, r(3))} ${pickFromList(LAST_NAMES, r(4))}`;
  const coo = `${pickFromList(FIRST_NAMES_M, r(5))} ${pickFromList(LAST_NAMES, r(6))}`;

  const ceoEmail = `${slugForEmail(ceo.split(" ")[0])}.${slugForEmail(ceo.split(" ").slice(-1)[0])}@${slug}.tn`;
  const cfoEmail = `${slugForEmail(cfo.split(" ")[0])}.${slugForEmail(cfo.split(" ").slice(-1)[0])}@${slug}.tn`;
  const cooEmail = `${slugForEmail(coo.split(" ")[0])}.${slugForEmail(coo.split(" ").slice(-1)[0])}@${slug}.tn`;

  return [
    {
      role: "Dirigeant · Promoteur",
      name: ceo,
      email: ceoEmail,
      phone: tunisianPhone(r(11)),
    },
    {
      role: "Directeur Financier",
      name: cfo,
      email: cfoEmail,
      phone: tunisianPhone(r(13)),
    },
    {
      role: "Directeur des opérations",
      name: coo,
      email: cooEmail,
      phone: tunisianPhone(r(17)),
    },
    {
      role: "Investment Manager · Wakil",
      name: "Mehdi Slimane",
      email: "mehdi.slimane@zitouna.tn",
      phone: "+216 71 100 200",
    },
  ];
}

export function ContactsPanel({
  companyName,
  detail,
}: {
  companyName: string;
  detail: CompanyDetail | null;
}) {
  const contacts = useMemo(
    () => buildContacts(companyName, detail),
    [companyName, detail],
  );

  return (
    <section className="flex h-full flex-col">
      <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
        <Users className="h-3.5 w-3.5" /> Contacts clés
      </div>
      <ul className="grid flex-1 auto-rows-fr gap-2 sm:grid-cols-2">
        {contacts.map((c) => (
          <li
            key={c.role}
            className="flex h-full flex-col rounded-2xl border-2 border-foreground bg-card px-4 py-3 shadow-[0_3px_0_0_var(--color-foreground)]"
          >
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/60">
              {c.role}
            </div>
            <div className="mt-1 text-sm font-semibold leading-tight">
              {c.name}
            </div>
            <div className="mt-auto flex flex-col gap-1 pt-2 font-mono text-[11px]">
              <a
                href={`mailto:${c.email}`}
                className="inline-flex items-center gap-1.5 text-foreground/80 hover:text-foreground hover:underline"
              >
                <Mail className="h-3 w-3 shrink-0" />
                <span className="truncate">{c.email}</span>
              </a>
              <a
                href={`tel:${c.phone.replace(/\s/g, "")}`}
                className="inline-flex items-center gap-1.5 text-foreground/80 hover:text-foreground hover:underline"
              >
                <Phone className="h-3 w-3 shrink-0" />
                <span className="tabular-nums">{c.phone}</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
