/**
 * Unit test for the rich-text sanitiser (policy content).
 *   npx tsx --conditions=react-server scripts/sanitize-test.ts
 */
import { sanitizeRichText } from "../src/lib/sanitize";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, extra = "") => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
};
const cases: [string, string, (out: string) => boolean][] = [
  ["script tags removed", "<p>a</p><script>alert(1)</script>", (o) => !/script/i.test(o) && o.includes("<p>a</p>")],
  ["event handlers removed", '<p onclick="x()">t</p><img src=x onerror=alert(1)>', (o) => !/onclick|onerror|<img/i.test(o)],
  ["javascript: links neutralised", '<a href="javascript:alert(1)">x</a>', (o) => !/javascript:/i.test(o)],
  ["data: links neutralised", '<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>', (o) => !/data:/i.test(o)],
  ["iframe / object / style removed", '<iframe src="https://e.com"></iframe><object></object><style>body{}</style><p>ok</p>', (o) => o === "<p>ok</p>"],
  ["inline styles and classes removed", '<p style="color:red" class="x">t</p>', (o) => o === "<p>t</p>"],
  ["allowed formatting kept", "<h2>H</h2><h3>S</h3><p><strong>b</strong> <em>i</em></p><ul><li>u</li></ul><ol><li>o</li></ol>", (o) => o === "<h2>H</h2><h3>S</h3><p><strong>b</strong> <em>i</em></p><ul><li>u</li></ul><ol><li>o</li></ol>"],
  ["external links get rel=noopener + new tab", '<a href="https://example.com">x</a>', (o) => o.includes('rel="noopener noreferrer"') && o.includes('target="_blank"')],
  ["internal, mailto and tel links kept", '<a href="/contact">c</a><a href="mailto:a@b.co">m</a><a href="tel:+92300">t</a>', (o) => o.includes('href="/contact"') && o.includes('href="mailto:a@b.co"') && o.includes('href="tel:+92300"')],
  ["protocol-relative links dropped", '<a href="//evil.example">x</a>', (o) => !o.includes("evil.example")],
  ["h1/h4 mapped to allowed levels", "<h1>a</h1><h4>b</h4>", (o) => o === "<h2>a</h2><h3>b</h3>"],
  ["SVG / math payloads removed", '<svg><script>alert(1)</script></svg><math><mi xlink:href="javascript:alert(1)">x</mi></math>', (o) => !/svg|math|script|javascript/i.test(o)],
];
for (const [name, input, ok] of cases) {
  const out = sanitizeRichText(input);
  check(name, ok(out), out.slice(0, 120));
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
