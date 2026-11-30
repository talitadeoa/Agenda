import test from "node:test";
import assert from "node:assert/strict";

import { sanitizePageContent } from "../app/shared/utils/validation.ts";

test("sanitizePageContent converts span inline styles to semantic formatting tags", () => {
  const input = [
    '<span style="font-weight: bold;">Bold</span>',
    '<span style="font-style: italic;">Italic</span>',
    '<span style="text-decoration: underline;">Underline</span>',
    '<span style="font-weight: 700; font-style: italic; text-decoration-line: underline;">All</span>',
  ].join(" ");

  const output = sanitizePageContent(input);

  assert.equal(
    output,
    "<strong>Bold</strong> <em>Italic</em> <u>Underline</u> <strong><em><u>All</u></em></strong>",
  );
});

test("sanitizePageContent does not double the line breaks added by contentEditable block wrappers", () => {
  assert.equal(
    sanitizePageContent("<div>hello</div><div>world</div>"),
    "hello<br>world",
  );
  assert.equal(
    sanitizePageContent("hello<div>world</div>"),
    "hello<br>world",
  );
  assert.equal(
    sanitizePageContent("<div>a</div><div>b</div><div>c</div>"),
    "a<br>b<br>c",
  );
  assert.equal(
    sanitizePageContent("<p>a</p><p>b</p>"),
    "a<br>b",
  );
  assert.equal(
    sanitizePageContent("<ul><li>a</li><li>b</li></ul>"),
    "a<br>b",
  );
});

test("sanitizePageContent keeps a single blank line for empty contentEditable blocks", () => {
  assert.equal(
    sanitizePageContent("hello<div><br></div><div>world</div>"),
    "hello<br><br>world",
  );
});

test("sanitizePageContent preserves explicit line breaks and is idempotent", () => {
  const samples = [
    "hello<div>world</div>",
    "<div>a</div><div>b</div>",
    "hello<div><br></div><div>world</div>",
    "a<br><br>b",
    "a<br>b<br>",
    "line1\nline2",
    "<div>a</div>tail",
  ];

  for (const sample of samples) {
    const once = sanitizePageContent(sample);
    assert.equal(sanitizePageContent(once), once);
    assert.equal(sanitizePageContent(sanitizePageContent(once)), once);
  }

  assert.equal(sanitizePageContent("a<br><br>b"), "a<br><br>b");
  assert.equal(sanitizePageContent("<div>a</div>tail"), "a<br>tail");
});
