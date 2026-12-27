import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  listPendingWorkflows,
  proposeWorkflowAction,
  queryOpsMetrics,
  searchDocuments,
} from "../src/tools.js";

describe("@opspilot/mcp-server tools", () => {
  it("retrieves grounded SOP chunks for onboarding queries", () => {
    const hits = searchDocuments("adviser onboarding automated post-agreement actions");
    assert.ok(hits.length >= 1);
    assert.equal(hits[0].code, "SOP-01");
  });

  it("returns live ops metrics snapshot", () => {
    const metrics = queryOpsMetrics();
    assert.equal(metrics.activeAdvisers, 312);
    assert.equal(metrics.visibleLoadTimeSec, 1.31);
  });

  it("enforces deterministic idempotency keys on workflow proposals", () => {
    const first = proposeWorkflowAction({
      actionType: "compliance_escalation",
      targetSystem: "Compliance Desk",
      summary: "Missing KYC proof of residence for ADV-900",
    });
    const duplicate = proposeWorkflowAction({
      actionType: "compliance_escalation",
      targetSystem: "Compliance Desk",
      summary: "Missing KYC proof of residence for ADV-900",
    });
    assert.equal(first.id, duplicate.id);
    assert.equal(first.idempotencyKey, duplicate.idempotencyKey);
    assert.equal(listPendingWorkflows().length, 1);
  });
});
