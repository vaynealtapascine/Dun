import { expect, it } from "vitest";
import { goBack, onBack } from "./back";

it("closes the newest first, one per press, then has nothing left", () => {
  const closed: string[] = [];
  const open = (name: string) => {
    const forget = onBack(() => { closed.push(name); forget(); });
    return forget;
  };
  open("settings");
  open("sheet");
  expect(goBack()).toBe(true);
  expect(closed).toEqual(["sheet"]);
  expect(goBack()).toBe(true);
  expect(closed).toEqual(["sheet", "settings"]);
  expect(goBack()).toBe(false);
});

it("closes the form that a sheet handed over to, not the sheet", () => {
  const closed: string[] = [];
  const sheet = onBack(() => closed.push("sheet"));
  const form = onBack(() => closed.push("form"));
  sheet();
  sheet();
  goBack();
  expect(closed).toEqual(["form"]);
  form();
  expect(goBack()).toBe(false);
});
