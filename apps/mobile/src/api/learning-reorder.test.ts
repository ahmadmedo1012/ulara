/**
 * The lecture reorder body against the published contract. The app sent
 * {orderedIds}; the server's strict schema takes {ids} only, so every
 * reorder from the phone answered 400. The expected keys are read from
 * docs/api/openapi.json (generated from the route's schema), not retyped.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { learningApi } from "./learning";

const openapi = JSON.parse(readFileSync(join(__dirname, "../../../../docs/api/openapi.json"), "utf8"));

test("reorderLectures sends the body the reorder route accepts", async () => {
  const fetchMock = jest.fn(async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify({ data: { ok: true, count: 2 } }),
  }));
  globalThis.fetch = fetchMock as never;

  await learningApi.reorderLectures("off1", ["b", "a"]);

  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { method: string; body: string }];
  expect(url).toMatch(/\/offerings\/off1\/lectures\/reorder$/);
  expect(init.method).toBe("POST");

  const operation = openapi.paths["/api/v1/offerings/{offeringId}/lectures/reorder"].post;
  const ref: string = operation.requestBody.content["application/json"].schema.$ref;
  const schema = openapi.components.schemas[ref.split("/").pop()!];
  const body = JSON.parse(init.body);
  expect(schema.additionalProperties).toBe(false);
  expect(Object.keys(body).filter((k) => !(k in schema.properties))).toEqual([]);
  expect(schema.required.filter((k: string) => !(k in body))).toEqual([]);
  expect(body.ids).toEqual(["b", "a"]);
});
