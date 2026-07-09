import type { Check, CheckContext, CheckResult } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const securityCheck: Check = {
  id: "check.security",
  name: "Security Audit",
  category: "security",
  critical: true,
  gates: ["gate.security.critical"],
  async run(ctx: CheckContext): Promise<CheckResult> {
    if (!ctx.probes.security) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const s = await ctx.probes.security();
    const findings = [];

    const requireFlag = (ok: boolean, id: string, message: string, sev: "critical" | "high" | "medium" = "high") => {
      if (!ok) findings.push(finding(id, sev, message, `Enable ${id}.`));
    };
    requireFlag(s.auth, "security.auth", "Authentication is not enforced", "critical");
    requireFlag(s.rbac, "security.rbac", "RBAC not enforced", "critical");
    requireFlag(s.jwtValidation, "security.jwt", "JWT validation missing", "critical");
    requireFlag(s.sessionSecure, "security.session", "Session cookies not hardened");
    requireFlag(s.rateLimit, "security.ratelimit", "Rate limiting missing");
    requireFlag(s.secretsManaged, "security.secrets", "Secrets not managed via secret store", "critical");
    requireFlag(s.promptInjectionGuard, "security.prompt-injection", "Prompt injection protection missing");
    requireFlag(s.sqlInjectionSafe, "security.sqli", "SQL injection safeguards missing", "critical");
    requireFlag(s.xssSafe, "security.xss", "XSS safeguards missing");
    requireFlag(s.csrfSafe, "security.csrf", "CSRF safeguards missing");
    requireFlag(s.ssrfSafe, "security.ssrf", "SSRF safeguards missing");
    requireFlag(s.fileUploadValidated, "security.upload", "File uploads not validated");
    requireFlag(s.webhookSignatureVerified, "security.webhook", "Webhook signatures not verified", "critical");
    requireFlag(s.signedUrls, "security.signed-urls", "Signed URLs not used");
    requireFlag(s.auditLogs, "security.audit", "Audit logs missing");
    requireFlag(s.encryptionAtRest, "security.encryption-rest", "Encryption at rest missing", "critical");
    requireFlag(s.encryptionInTransit, "security.encryption-transit", "Encryption in transit missing", "critical");

    if (s.criticalVulns > 0)
      findings.push(finding("security.vuln.critical", "critical", `${s.criticalVulns} critical vulnerabilities`, "Patch immediately."));
    if (s.highVulns > 0)
      findings.push(finding("security.vuln.high", "high", `${s.highVulns} high-severity vulnerabilities`));
    if (s.mediumVulns > 5)
      findings.push(finding("security.vuln.medium", "medium", `${s.mediumVulns} medium vulnerabilities`));

    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
