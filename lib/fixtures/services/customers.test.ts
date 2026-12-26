import { describe, expect, it } from "vitest";

import { MOCK_ADMIN, MOCK_LEARNER } from "@/lib/fixtures/seed/users";
import { exportUsersCsv, importUsers, listCustomers, setPassword } from "./customers";

describe("demo customers", () => {
  it("imports from CSV, escapes formulas on export and spends a link once", async () => {
    await expect(listCustomers({}, MOCK_LEARNER)).rejects.toMatchObject({ status: 403 });

    const { rows } = await importUsers(
      { csv: 'email,name,tags\nnew@example.com,"=SUM(1), x",Cohort A\nbad,x,' },
      MOCK_ADMIN,
    );
    expect(rows.map((r) => r.status)).toEqual(["created", "error"]);
    expect(await exportUsersCsv({ tag: "cohort a" }, MOCK_ADMIN)).toContain(`"'=SUM(1), x"`);

    const token = rows[0]!.password_link!.url.split("#token=")[1]!;
    await setPassword(token, "a-long-password-1");
    await expect(setPassword(token, "a-long-password-1")).rejects.toMatchObject({ status: 400 });
  });
});
