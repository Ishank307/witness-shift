import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { jobs, verify } from "../src/policies.mjs";
const folder = new URL("./cases/", import.meta.url);
if (existsSync(folder)) {
  for (const file of readdirSync(folder).filter((name) =>
    name.endsWith(".json"),
  )) {
    const rows = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
    for (const { key, example } of rows) {
      test(`${file}: ${key} still kills its mutant`, () => {
        assert.equal(
          verify(
            jobs.find((job) => job.id === key),
            example,
          ),
          true,
        );
      });
    }
  }
}
