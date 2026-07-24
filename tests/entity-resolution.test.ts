import { describe, expect, it } from "vitest";
import { findCompany, findPersonGlobal, resolveCompany, similarity } from "../src/lib/entity-resolution";

describe("findCompany", () => {
  it("resolves an exact substring to a single company", () => {
    const r = findCompany("Vertex");
    expect(r.status).toBe("found");
    if (r.status === "found") expect(r.match.name).toBe("Vertex Logistics");
  });

  it("resolves across punctuation (OBrien -> O'Brien Analytics) as an exact-confidence match", () => {
    const r = findCompany("OBrien Analytics");
    expect(r.status).toBe("found");
    if (r.status === "found") expect(r.match.name).toBe("O'Brien Analytics");
  });

  it("flags a substring shared by multiple companies as ambiguous", () => {
    // "Harbor" appears in both "Harbor Financial" and "Harbor Analytics".
    const r = findCompany("Harbor");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.candidates.length).toBeGreaterThan(1);
  });

  it("NEVER auto-selects a fuzzy match — a typo comes back ambiguous, not found", () => {
    const r = findCompany("Vertx Logistcs");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.candidates).toContain("Vertex Logistics");
  });

  it("returns not_found when nothing is even close", () => {
    expect(findCompany("Zzyzx Holdings").status).toBe("not_found");
  });
});

describe("findPersonGlobal", () => {
  it("resolves a first name to a single contact", () => {
    const r = findPersonGlobal("Priya");
    expect(r.status).toBe("found");
    if (r.status === "found") expect(r.match.company_name).toBe("Meridian Health");
  });

  it("fuzzy-matches a nickname but does not auto-select it", () => {
    const r = findPersonGlobal("Mike Torres");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.candidates.join()).toContain("Michael Torres");
  });
});

describe("resolveCompany", () => {
  it("derives the company from a contact name when no company is given", () => {
    const r = resolveCompany({ person_name: "Jordan Lee" });
    expect(r.status).toBe("found");
    if (r.status === "found") {
      expect(r.company.name).toBe("Vertex Logistics");
      expect(r.resolvedPerson?.first_name).toBe("Jordan");
    }
  });

  it("needs at least one anchor", () => {
    expect(resolveCompany({}).status).toBe("not_found");
  });
});

describe("similarity", () => {
  it("is 1.0 for identical strings and low for unrelated ones", () => {
    expect(similarity("Vertex Logistics", "Vertex Logistics")).toBeCloseTo(1, 5);
    expect(similarity("Vertex Logistics", "Harbor Financial")).toBeLessThan(0.3);
  });
});
