import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  listPendingWorkflows,
  proposeWorkflowAction,
  queryOpsMetrics,
  searchDocuments,
} from "../src/tools.js";

describe("@opspilot/mcp-server tools", () => {
  it("retrieves grounded handbook chunks for onboarding queries", () => {
    const hits = searchDocuments("new hire onboarding automated Day-1 setup actions");
    assert.ok(hits.length >= 1);
    assert.equal(hits[0].code, "HB-01");
  });

  it("returns live helpdesk metrics snapshot", () => {
    const metrics = queryOpsMetrics();
    assert.equal(metrics.activeEmployees, 312);
    assert.equal(metrics.visibleLoadTimeSec, 1.31);
  });

  it("enforces deterministic idempotency keys on action proposals", () => {
    const first = proposeWorkflowAction({
      actionType: "expense_approval",
      targetSystem: "Finance Reimbursement",
      summary: "Home-office monitor reimbursement ($450) for Sarah",
    });
    const duplicate = proposeWorkflowAction({
      actionType: "expense_approval",
      targetSystem: "Finance Reimbursement",
      summary: "Home-office monitor reimbursement ($450) for Sarah",
    });
    assert.equal(first.id, duplicate.id);
    assert.equal(first.idempotencyKey, duplicate.idempotencyKey);
    assert.equal(listPendingWorkflows().length, 1);
  });
});
