import assert from "node:assert/strict";
import test from "node:test";
import { monthlyRate } from "../src/edition.ts";

test("the rate's explicit USD label takes precedence over the original currency", () => {
  for (const rate of [
    "US$12/month/user",
    "$12 USD per user per month",
    "$12 per user per month in USD",
    "$12 per user per month USD",
    "$12 per user per month (USD)",
  ]) {
    assert.equal(monthlyRate("After converting from CAD, " + rate + "."), 1200, rate);
  }
});

test("a separate mention of USD cannot turn Canadian dollars into US dollars", () => {
  for (const suffix of [", USD pricing varies.", " (USD pricing varies)", " — USD pricing varies"]) {
    assert.equal(monthlyRate("CAD $12 per user per month" + suffix), null, suffix);
  }
  assert.equal(monthlyRate("$12 per user per month in CAD"), null);
  assert.equal(monthlyRate("CAD software costs $12 per user per month"), 1200);
});
