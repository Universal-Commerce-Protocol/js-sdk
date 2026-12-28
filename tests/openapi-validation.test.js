// Copyright 2026 UCP Authors
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const { Ajv2020 } = require("ajv/dist/2020");
const addFormats = require("ajv-formats");
const openapi = require("../src/openapi.json");

// Same setup as the README Validation recipe.
const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
ajv.addSchema(openapi, "ucp");
const schema = (name) => ajv.getSchema(`ucp#/components/schemas/${name}`);

const accepts = (validate, values) => {
  for (const v of values) assert.ok(validate(v), JSON.stringify(v));
};
const rejects = (validate, values) => {
  for (const v of values) assert.equal(validate(v), false, JSON.stringify(v));
};

describe("bundled openapi.json validates with Ajv", () => {
  it("accepts a valid Checkout and rejects one missing a required field", () => {
    const checkout = schema("Checkout");
    const valid = {
      ucp: { version: "2026-08-25", payment_handlers: {} },
      id: "chk_1",
      status: "incomplete",
      currency: "USD",
      line_items: [],
      totals: [
        { type: "subtotal", amount: 500 },
        { type: "total", amount: 500 },
      ],
      links: [],
    };
    assert.ok(checkout(valid), ajv.errorsText(checkout.errors));
    const noCurrency = { ...valid };
    delete noCurrency.currency;
    rejects(checkout, [noCurrency]);
  });

  it("keeps the HttpsUrl and PermalinkEndpoint patterns", () => {
    const https = schema("HttpsUrl");
    accepts(https, [
      "https://a.example/x",
      "HTTPS://a.example/x",
      "Https://a.example",
    ]);
    rejects(https, [
      "http://a.example/x",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "//a.example/x",
      "ftp://a.example/x",
    ]);

    const permalink = schema("PermalinkConfig");
    const ep = (endpoint) => ({ endpoint });
    accepts(permalink, ["https://a.example", "https://a.example/shop"].map(ep));
    rejects(
      permalink,
      [
        "http://a.example/shop",
        "https://a.example/",
        "https://a.example/shop/",
        "https://a.example/shop?item=1",
        "https://a.example/shop#top",
        "https://user@a.example/shop",
      ].map(ep)
    );
  });

  it("keeps constraint schemas closed", () => {
    const vc = schema("ValueConstraint");
    accepts(vc, [{ const: "US" }, { enum: ["US", "CA"] }]);
    rejects(vc, [
      { const: "US", extra: 1 },
      { enum: ["US"], extra: 1 },
    ]);
  });
});
