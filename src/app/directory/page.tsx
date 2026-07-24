import { getCompanies, getPeople } from "@/lib/data";

export default function DirectoryPage() {
  const companies = getCompanies();
  const people = getPeople();

  return (
    <div>
      <div className="mb-5 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Directory</h1>
        <p className="text-sm text-muted">{companies.length} companies · {people.length} contacts</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {companies.map((c) => {
          const contacts = people.filter((p) => p.company_id === c.id);
          return (
            <div key={c.id} className="rounded-lg border border-edge bg-panel/60 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-medium">{c.name}</h2>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                    c.tier === "directory" ? "bg-accent/20 text-accent" : "bg-edge text-muted"
                  }`}
                >
                  {c.tier}
                </span>
              </div>
              <p className="text-xs text-muted">
                {c.industry} · {c.city}, {c.state}
              </p>
              <ul className="mt-3 space-y-1">
                {contacts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between text-sm">
                    <span>
                      {p.first_name} {p.last_name}
                      <span className="ml-2 text-xs text-muted">{p.title}</span>
                    </span>
                    <span className="text-xs text-muted">{p.email}</span>
                  </li>
                ))}
                {contacts.length === 0 && <li className="text-xs text-muted/60">No contacts yet</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
