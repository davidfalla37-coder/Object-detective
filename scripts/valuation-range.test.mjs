import test from "node:test";
import assert from "node:assert/strict";
import {parseGbpRange,combineGbpRanges} from "../supabase/functions/investigate-object-free-preview/valuation-range.mjs";
test("GBP range formats preserve both endpoints",()=>{assert.deepEqual(parseGbpRange("£32–55"),{low:32,high:55});assert.deepEqual(parseGbpRange("£1,200–£1,400"),{low:1200,high:1400});});
test("reject reversed and nonrange estimates",()=>{assert.equal(parseGbpRange("£89–£18"),null);assert.equal(parseGbpRange("£35"),null);});
test("nonoverlapping or unsupported prices are not merged into misleading spans",()=>{assert.equal(combineGbpRanges({low:18,high:30},{low:55,high:89},true),null);assert.equal(combineGbpRanges({low:18,high:89},null,true),null);});
test("reject overlapping but excessively broad estimates",()=>{assert.equal(combineGbpRanges({low:18,high:89},{low:18,high:89},true),null);});
test("use overlapping ranges without inventing precision",()=>{assert.deepEqual(combineGbpRanges({low:32,high:55},{low:35,high:50},false),{low:31,high:56});});
