import { describe, expect, it } from "vitest";
import { coffees } from "@/src/content/coffees";
import { submitSampleRequest } from "./actions";

describe("Server Action submitSampleRequest", () => {
  it("mengembalikan status error dan daftar field bermasalah untuk input tidak valid", async () => {
    const fd = new FormData();
    fd.set("name", "A");
    fd.set("company", "X");
    fd.set("email", "bukan-email");
    fd.set("country", "I");
    fd.set("volume", "invalid");

    const hasil = await submitSampleRequest({ status: "idle" }, fd);

    expect(hasil.status).toBe("error");
    expect(hasil.errors).toEqual({
      name: "name",
      company: "company",
      email: "email",
      country: "country",
      coffees: "coffees",
      volume: "volume",
    });
  });

  it("mengembalikan status unavailable untuk input sah", async () => {
    const fd = new FormData();
    fd.set("name", "Pembeli Uji");
    fd.set("company", "Roastery Nusantara");
    fd.set("email", "buyer@uji.local");
    fd.set("country", "Indonesia");
    fd.append("coffees", coffees[0].slug);
    fd.set("volume", "1to10");
    fd.set("message", "Mohon kirim sampel 500g.");

    const hasil = await submitSampleRequest({ status: "idle" }, fd);

    expect(hasil.status).toBe("unavailable");
    expect(hasil.values?.coffees).toEqual([coffees[0].slug]);
  });
});
