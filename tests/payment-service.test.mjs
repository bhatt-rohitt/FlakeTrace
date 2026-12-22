import { test } from "node:test";
import assert from "node:assert/strict";
import { processPayment } from "../fixtures/repair-demo/payment-service.mjs";

test("missing payment returns an empty string", () => {
  assert.equal(processPayment(undefined), "");
  assert.equal(processPayment(null), "");
});

test("successful payment keeps the existing completion message", () => {
  assert.equal(processPayment({ status: "SUCCESS", message: null }), "Payment completed");
});

test("non-success payment uppercases its message", () => {
  assert.equal(processPayment({ status: "FAILED", message: "declined" }), "DECLINED");
});

test("non-success payment with missing message returns an empty string", () => {
  assert.equal(processPayment({ status: "FAILED" }), "");
});

test("non-success payment with null message returns an empty string", () => {
  assert.equal(processPayment({ status: "FAILED", message: null }), "");
});

test("non-success payment with undefined message returns an empty string", () => {
  assert.equal(processPayment({ status: "FAILED", message: undefined }), "");
});
