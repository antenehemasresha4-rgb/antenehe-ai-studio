import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const indexHtml = await readFile(new URL("../index.html", import.meta.url), "utf8");
const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("the first screen offers the locked Owner and open Visitor choices",()=>{
  assert.match(indexHtml,/id="entryGate"/);
  assert.match(indexHtml,/id="enterOwner"/);
  assert.match(indexHtml,/id="enterVisitor"/);
  assert.match(indexHtml,/LOCKED/);
  assert.match(indexHtml,/data-am="ክፍት"/);
});

test("Visitor entry stays open while Owner entry checks Supabase role",()=>{
  assert.match(appSource,/enterStudio\("visitor"\)/);
  assert.match(appSource,/getStudioAuthState\(\)/);
  assert.match(appSource,/state\.user&&state\.role==="owner"/);
  assert.match(appSource,/openStudioAccountDialog\(\{ownerOnly:true\}\)/);
});
